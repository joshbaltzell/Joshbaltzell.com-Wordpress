#!/bin/sh
# Tests jb-toy-files.php on a throwaway WordPress: its own files, its own database server, its own users.
# Nothing in the Local site is written to; its WordPress files are only copied.
#
#   . "$HOME/Local Sites/joshbaltzell.com/app/.envrc"   PHP and WP-CLI
#   tests/toy-uploads.sh                                run the tests
#   tests/toy-uploads.sh node some-script.js            run something else against the throwaway site
#
# Needs a mysqld. It looks in Local's own folder; set MYSQLD to use another.
set -eu

REPO=$(cd "$(dirname "$0")/.." && pwd)
CORE="${LOCAL_SITE:-$HOME/Local Sites/joshbaltzell.com/app/public}"
PLUGIN="${PLUGIN:-$REPO/wp-content/mu-plugins/jb-toy-files.php}"
PORT="${PORT:-8931}"
DBPORT="${DBPORT:-8932}"
MYSQLD="${MYSQLD:-$(ls "$HOME/Library/Application Support/Local/lightning-services"/mysql-8*/bin/darwin-arm64/bin/mysqld 2>/dev/null | tail -1)}"
[ -x "$MYSQLD" ] || { echo "No mysqld found. Set MYSQLD." >&2; exit 1; }
export XDEBUG_MODE=off DBPORT
if curl -s -o /dev/null "http://127.0.0.1:$PORT/"; then echo "Port $PORT is in use. Set PORT." >&2; exit 1; fi

WORK=$(mktemp -d "${TMPDIR:-/tmp}/toys.XXXXXX")
DBPID=; WEBPID=
cleanup() {
	[ -z "$WEBPID" ] || kill $(pgrep -P "$WEBPID") "$WEBPID" 2>/dev/null || true # its workers outlive it otherwise
	[ -z "$DBPID" ] || kill "$DBPID" 2>/dev/null || true
	wait 2>/dev/null || true
	rm -rf "$WORK"
}
trap cleanup EXIT
trap 'exit 1' INT TERM

# WordPress, copied (never linked: a linked wp-load.php would find Local's wp-config.php).
SITE="$WORK/site"
mkdir -p "$SITE/wp-content/mu-plugins" "$SITE/wp-content/themes/blank" "$WORK/tmp"
cp -R "$CORE/wp-admin" "$CORE/wp-includes" "$SITE/"
for f in "$CORE"/*.php; do
	[ "$(basename "$f")" = wp-config.php ] || cp "$f" "$SITE/"
done
cp "$PLUGIN" "$SITE/wp-content/mu-plugins/jb-toy-files.php"
echo '/* Theme Name: Blank */' > "$SITE/wp-content/themes/blank/style.css"
echo '<?php echo "blank";' > "$SITE/wp-content/themes/blank/index.php"
cat > "$SITE/wp-config.php" <<PHP
<?php
define( 'DB_NAME', 'toys' ); define( 'DB_USER', 'root' ); define( 'DB_PASSWORD', '' );
define( 'DB_HOST', '127.0.0.1:$DBPORT' ); define( 'DB_CHARSET', 'utf8mb4' ); define( 'DB_COLLATE', '' );
define( 'WP_ENVIRONMENT_TYPE', 'production' ); define( 'WP_HTTP_BLOCK_EXTERNAL', true );
define( 'DISABLE_WP_CRON', true ); define( 'AUTOMATIC_UPDATER_DISABLED', true );
define( 'WP_DEFAULT_THEME', 'blank' ); define( 'WP_TEMP_DIR', '$WORK/tmp' );
define( 'WP_DEBUG', true ); define( 'WP_DEBUG_DISPLAY', false ); define( 'WP_DEBUG_LOG', '$WORK/debug.log' );
// The tests ask for a plain-HTTP visit, or for uploads to be off, with these headers.
if ( empty( \$_SERVER['HTTP_X_TEST_PLAIN'] ) ) { \$_SERVER['HTTPS'] = 'on'; }
if ( empty( \$_SERVER['HTTP_X_TEST_OFF'] ) ) { define( 'JB_TOY_UPLOADS', true ); }
\$table_prefix = 'wp_';
if ( ! defined( 'ABSPATH' ) ) { define( 'ABSPATH', __DIR__ . '/' ); }
require_once ABSPATH . 'wp-settings.php';
PHP

"$MYSQLD" --no-defaults --initialize-insecure --datadir="$WORK/db" --log-error="$WORK/init.err"
"$MYSQLD" --no-defaults --datadir="$WORK/db" --port="$DBPORT" --bind-address=127.0.0.1 \
	--socket="$WORK/m.sock" --mysqlx=OFF --log-error="$WORK/db.err" --pid-file="$WORK/db.pid" &
DBPID=$!
n=0
until php -r "mysqli_report(0); \$m=@mysqli_connect('127.0.0.1','root','','',$DBPORT); exit(\$m && \$m->query('CREATE DATABASE IF NOT EXISTS toys') ? 0 : 1);"; do
	n=$((n + 1)); [ $n -lt 60 ] || { cat "$WORK/db.err" >&2; exit 1; }
	sleep 0.5
done

wpt() { wp --path="$SITE" --quiet "$@"; }
wpt core install --url="https://127.0.0.1:$PORT" --title=Test --admin_user=boss --admin_password=boss-pass --admin_email=boss@example.com --skip-email
wpt rewrite structure '/%postname%/'
wpt user create bot bot@example.com --role=jb_toy_uploader --user_pass=bot-pass
wpt user create ed ed@example.com --role=editor --user_pass=ed-pass
TOY_BOT="bot:$(wp --path="$SITE" user application-password create bot test --porcelain)"
TOY_BOSS="boss:$(wp --path="$SITE" user application-password create boss test --porcelain)"
TOY_ED="ed:$(wp --path="$SITE" user application-password create ed test --porcelain)"
wpt post create --post_title='Test toy' --post_name=test-toy --post_status=publish --meta_input='{"toy_play_url":"/play/test-toy/"}'
wpt post create --post_title='Second toy' --post_name=second-toy --post_status=publish --meta_input='{"toy_play_url":"https://example.com/"}'
wpt post create --post_title='Other name' --post_name=other-name --post_status=draft --meta_input='{"toy_play_url":"/play/test-toy/"}'
wpt eval 'for ( $i = 0; $i < 7; $i++ ) { wp_insert_post( array( "post_title" => "Many $i", "post_name" => "many-$i", "post_status" => "publish", "meta_input" => array( "toy_play_url" => "/play/race-toy/" ) ) ); }'
for toy in test-toy second-toy race-toy same-toy busy-toy; do
	mkdir -p "$SITE/wp-content/uploads/toys/$toy/v1"
	echo '<!doctype html>first' > "$SITE/wp-content/uploads/toys/$toy/v1/index.html"
done

PHP_CLI_SERVER_WORKERS=8 php -d upload_max_filesize=64M -d post_max_size=64M -d memory_limit=512M \
	-S "127.0.0.1:$PORT" -t "$SITE" > "$WORK/web.log" 2>&1 &
WEBPID=$!
n=0
until curl -s -o /dev/null "http://127.0.0.1:$PORT/wp-login.php"; do
	n=$((n + 1)); [ $n -lt 40 ] || { cat "$WORK/web.log" >&2; exit 1; }
	sleep 0.25
done

export TOY_BOT TOY_BOSS TOY_ED TOY_SITE="http://127.0.0.1:$PORT" TOY_ROOT="$SITE" TOY_WORK="$WORK"
if [ $# -gt 0 ]; then "$@"; else php "$REPO/tests/toy-uploads.php"; fi
