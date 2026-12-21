<?php
/**
 * Plugin Name: JB Toy Files
 * Description: Add small browser toys from the admin. Upload a ZIP of a toy's folder, or paste a one-page toy, and WordPress serves it from its own frozen version folder, /wp-content/uploads/toys/<name>/v<n>/. Every upload is a new version and old versions never change, so an article that embeds one keeps showing it. Posts → Toy files. Administrators only.
 * Version: 1.0.0
 *
 * In a post: [game name="Price the Lemonade" toy="price-the-lemonade" version="1"] (the theme turns toy and
 * version into the address). Leave version out to get the newest.
 *
 * /play/<name>/ always redirects to the newest version; game posts' Play links use it.
 *
 * A script can add versions too, once wp-config.php turns that on. See "Uploads from a script" at the end.
 */

defined( 'ABSPATH' ) || exit;

const JB_TOYS_FOLDER    = 'toys';
const JB_TOYS_MAX_BYTES = 60 * 1024 * 1024; // what one toy may unpack to
const JB_TOYS_MAX_FILES = 3000;
const JB_TOYS_MAX_DEPTH = 12;               // folders inside folders
const JB_TOYS_MAX_ZIP   = 40 * 1024 * 1024; // the largest ZIP a script may send
const JB_TOYS_MAX_DAILY = 10;               // new versions of one toy in a day before a script is told to stop
const JB_TOYS_MAX_ALL   = 60;               // the same for all toys together
const JB_TOYS_ROLE      = 'jb_toy_uploader';
const JB_TOYS_CAP       = 'jb_upload_toys';

/**
 * The file types a toy may contain. Anything else in a ZIP is skipped, so nothing a server would run gets in.
 *
 * @return string[]
 */
function jb_toys_allowed_types() {
	return array( 'html', 'htm', 'js', 'mjs', 'css', 'json', 'map', 'txt', 'md', 'csv', 'xml', 'vtt', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'svg', 'ico', 'bmp', 'woff', 'woff2', 'ttf', 'otf', 'mp3', 'ogg', 'oga', 'wav', 'm4a', 'aac', 'flac', 'mp4', 'webm', 'glb', 'gltf', 'bin', 'wasm' );
}

/**
 * Where toys live on disk and on the web.
 *
 * @return array{dir: string, url: string}
 */
function jb_toys_base() {
	$up = wp_upload_dir( null, false );
	return array(
		'dir' => trailingslashit( $up['basedir'] ) . JB_TOYS_FOLDER,
		// The page's own scheme, so a site whose WordPress Address still says http:// doesn't embed toys as
		// http:// inside an https:// page, which browsers block.
		'url' => set_url_scheme( trailingslashit( $up['baseurl'] ) . JB_TOYS_FOLDER ),
	);
}

/**
 * The version numbers a toy has, oldest first.
 *
 * @param string $slug The toy's name.
 * @return int[]
 */
function jb_toy_versions( $slug ) {
	$dir = jb_toys_base()['dir'] . '/' . sanitize_title( $slug );
	$out = array();
	if ( ! is_dir( $dir ) ) {
		return $out;
	}
	foreach ( (array) scandir( $dir ) as $entry ) {
		if ( preg_match( '/^v(\d+)$/', $entry, $m ) && is_dir( "$dir/$entry" ) ) {
			$out[] = (int) $m[1];
		}
	}
	sort( $out );
	return $out;
}

/**
 * Every toy, with its versions.
 *
 * @return array<string, int[]>
 */
function jb_toys_all() {
	$dir = jb_toys_base()['dir'];
	$out = array();
	if ( ! is_dir( $dir ) ) {
		return $out;
	}
	foreach ( (array) scandir( $dir ) as $entry ) {
		if ( '.' !== $entry[0] && is_dir( "$dir/$entry" ) ) {
			$out[ $entry ] = jb_toy_versions( $entry );
		}
	}
	ksort( $out );
	return $out;
}

/**
 * The page a version opens on: index.html when there is one, otherwise its first HTML page.
 *
 * @param string $slug    The toy's name.
 * @param int    $version The version.
 * @return string File name, or '' when the version has no page.
 */
function jb_toy_entry( $slug, $version ) {
	return jb_toys_page_in( jb_toys_base()['dir'] . '/' . sanitize_title( $slug ) . '/v' . (int) $version );
}

/**
 * The page a folder opens on: index.html when there is one, otherwise its first HTML page.
 *
 * @param string $dir The folder.
 * @return string File name, or '' when it has no page.
 */
function jb_toys_page_in( $dir ) {
	foreach ( array( 'index.html', 'index.htm' ) as $file ) {
		if ( is_file( "$dir/$file" ) ) {
			return $file;
		}
	}
	$pages = glob( "$dir/*.htm*" );
	return $pages ? basename( $pages[0] ) : '';
}

/**
 * The address of a toy's page. Version 0 means the newest.
 *
 * @param string $slug    The toy's name.
 * @param int    $version The version, or 0.
 * @return string The address, or '' when there is no such toy or version.
 */
function jb_toy_url( $slug, $version = 0 ) {
	$slug     = sanitize_title( $slug );
	$versions = jb_toy_versions( $slug );
	if ( ! $versions ) {
		return '';
	}
	$version = (int) $version ? (int) $version : (int) end( $versions );
	if ( ! in_array( $version, $versions, true ) ) {
		return '';
	}
	$entry = jb_toy_entry( $slug, $version );
	return $entry ? jb_toys_base()['url'] . "/$slug/v$version/$entry" : '';
}

/**
 * The address that always opens a toy's newest version: /play/<name>/. A game post's Play link uses it, so a
 * new upload reaches the post without editing it, while an article keeps embedding the version it names.
 *
 * @param string $slug The toy's name.
 * @return string
 */
function jb_toy_play_url( $slug ) {
	return home_url( '/play/' . sanitize_title( $slug ) . '/' );
}

/**
 * Answers /play/<name>/ with a short-lived redirect to the newest version (or a 404 for a toy that doesn't
 * exist). It reads the address itself, so it needs no rewrite rules and works with any permalink setting.
 * The redirect is never cached, so the next upload takes over at once.
 *
 * @param WP $wp The request.
 */
function jb_toys_play_redirect( $wp ) {
	$path = (string) wp_parse_url( isset( $_SERVER['REQUEST_URI'] ) ? wp_unslash( $_SERVER['REQUEST_URI'] ) : '', PHP_URL_PATH ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- only matched against a pattern.
	$base = untrailingslashit( (string) wp_parse_url( home_url(), PHP_URL_PATH ) );
	if ( ! preg_match( '#^' . preg_quote( $base, '#' ) . '/play/([a-z0-9-]+)/?$#', $path, $m ) ) {
		return;
	}
	$url = jb_toy_url( $m[1] );
	if ( '' === $url ) {
		return; // WordPress carries on and shows its 404 page
	}
	$query = (string) wp_parse_url( isset( $_SERVER['REQUEST_URI'] ) ? wp_unslash( $_SERVER['REQUEST_URI'] ) : '', PHP_URL_QUERY ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- passed on to the game as is, inside a URL.
	if ( '' !== $query ) {
		$url .= '?' . $query; // a game that reads options from its address still gets them
	}
	nocache_headers();
	header( 'X-Robots-Tag: noindex' );
	wp_redirect( $url, 302, 'JB Toy Files' ); // phpcs:ignore WordPress.Security.SafeRedirect -- our own uploads folder.
	exit;
}
add_action( 'parse_request', 'jb_toys_play_redirect', 0 );

/**
 * Removes a folder and everything in it (used to undo a failed upload).
 *
 * @param string $dir The folder.
 */
function jb_toys_remove_dir( $dir ) {
	if ( ! is_dir( $dir ) ) {
		return;
	}
	foreach ( (array) scandir( $dir ) as $entry ) {
		if ( '.' === $entry || '..' === $entry ) {
			continue;
		}
		$path = "$dir/$entry";
		if ( is_dir( $path ) && ! is_link( $path ) ) {
			jb_toys_remove_dir( $path );
		} else {
			@unlink( $path ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
		}
	}
	@rmdir( $dir ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
}

/**
 * Whether a ZIP entry is something a toy may hold: a plain file, inside the folder, of an allowed type.
 *
 * @param ZipArchive $z   The open ZIP.
 * @param int        $i   The entry's index.
 * @param string     $rel Its path inside the toy.
 * @return bool
 */
function jb_toys_entry_ok( $z, $i, $rel ) {
	$segments = explode( '/', $rel );
	if ( array_intersect( array( '', '.', '..' ), $segments ) || count( $segments ) > JB_TOYS_MAX_DEPTH ) {
		return false;
	}
	// Control characters, a Windows drive or stream (C:, a:b), and PHP under another ending (x.php.js), which some
	// servers run. Other double endings are fine: messages.pl.json is Polish.
	if ( preg_match( '/[\x00-\x1f\x7f:]/', $rel ) || preg_match( '/\.(php[^.]*|phtml|phar|pht)(\.|$)/i', basename( $rel ) ) ) {
		return false;
	}
	// A ZIP made on a Unix machine keeps each file's kind in the high half of its attributes. Only plain files pass, so no symlinks.
	$system = 0;
	$attr   = 0;
	if ( $z->getExternalAttributesIndex( $i, $system, $attr ) && ! in_array( ( $attr >> 16 ) & 0170000, array( 0, 0100000 ), true ) ) {
		return false;
	}
	return in_array( strtolower( pathinfo( $rel, PATHINFO_EXTENSION ) ), jb_toys_allowed_types(), true );
}

/**
 * The first few of the names that were left out, for a message. The caller still escapes it.
 *
 * @param string[] $names The names, as the ZIP has them.
 * @return string
 */
function jb_toys_some( $names ) {
	$some = array();
	foreach ( array_slice( $names, 0, 5 ) as $name ) {
		$some[] = mb_substr( sanitize_text_field( $name ), 0, 80 );
	}
	return implode( ', ', $some ) . ( count( $names ) > 5 ? ' and more' : '' );
}

/**
 * Unpacks a toy's ZIP into a folder. A single folder wrapping everything is stripped, macOS extras and hidden
 * files are left out, and only plain files of an allowed type with a path inside the folder are kept. A damaged
 * ZIP is refused, so a toy never goes up with pieces missing.
 *
 * @param string   $zip     The uploaded file.
 * @param string   $dest    An empty folder.
 * @param string[] $skipped Filled with the names that were left out.
 * @param bool     $strict  Refuse the whole ZIP when anything would be left out.
 * @return int|WP_Error Files written.
 */
function jb_toys_unpack( $zip, $dest, &$skipped, $strict = false ) {
	if ( ! class_exists( 'ZipArchive' ) ) {
		return new WP_Error( 'jb_toys', __( 'This server cannot open ZIP files (PHP\'s ZipArchive is missing). Paste a one-page toy instead.', 'jb-toybox' ) );
	}
	$z = new ZipArchive();
	if ( true !== $z->open( $zip ) ) {
		return new WP_Error( 'jb_toys', __( 'That file could not be opened as a ZIP.', 'jb-toybox' ) );
	}
	$result = jb_toys_unpack_open( $z, $dest, $skipped, $strict );
	$z->close();
	return $result;
}

/**
 * The work of jb_toys_unpack(), on a ZIP that is already open.
 *
 * @param ZipArchive $z       The open ZIP.
 * @param string     $dest    An empty folder.
 * @param string[]   $skipped Filled with the names that were left out.
 * @param bool       $strict  Refuse the whole ZIP when anything would be left out.
 * @return int|WP_Error Files written.
 */
function jb_toys_unpack_open( $z, $dest, &$skipped, $strict ) {
	/* translators: 1: number of files, 2: size in megabytes. */
	$too_big = new WP_Error( 'jb_toys', sprintf( __( 'That ZIP is too big for a toy here (at most %1$d files and %2$d MB unpacked).', 'jb-toybox' ), JB_TOYS_MAX_FILES, JB_TOYS_MAX_BYTES / 1048576 ) );
	if ( $z->numFiles > JB_TOYS_MAX_FILES * 3 ) { // folders and macOS extras aren't counted below, but they aren't free either
		return $too_big;
	}
	$damaged = new WP_Error( 'jb_toys', __( 'That ZIP is damaged, so nothing was added. Make it again and try once more.', 'jb-toybox' ) );
	$names   = array();
	$total   = 0;
	for ( $i = 0; $i < $z->numFiles; $i++ ) {
		$stat = $z->statIndex( $i );
		if ( false === $stat ) {
			return $damaged;
		}
		// Each size on its own first: one of 2^63 or more arrives as a negative number, which would cancel out the total.
		if ( $stat['size'] < 0 || $stat['size'] > JB_TOYS_MAX_BYTES ) {
			return $too_big;
		}
		$name = str_replace( '\\', '/', (string) $stat['name'] );
		if ( '/' === substr( $name, -1 ) || preg_match( '#(^|/)(__MACOSX|\.(?!\.?/))#', $name ) ) {
			continue;
		}
		$names[ $i ] = $name;
		$total      += (int) $stat['size'];
	}
	if ( ! $names ) {
		return new WP_Error( 'jb_toys', __( 'That ZIP has no files in it.', 'jb-toybox' ) );
	}
	if ( count( $names ) > JB_TOYS_MAX_FILES || $total > JB_TOYS_MAX_BYTES ) {
		return $too_big;
	}

	// If everything sits in one folder (the usual way a folder gets zipped), unpack its contents instead.
	$top = null;
	$one = true;
	foreach ( $names as $name ) {
		$parts = explode( '/', $name, 2 );
		if ( count( $parts ) < 2 || '..' === $parts[0] || ( null !== $top && $top !== $parts[0] ) ) {
			$one = false;
			break;
		}
		$top = $parts[0];
	}
	$strip = $one && null !== $top ? strlen( $top ) + 1 : 0;

	$keep = array();
	foreach ( $names as $i => $name ) {
		$rel = (string) substr( $name, $strip );
		if ( jb_toys_entry_ok( $z, $i, $rel ) ) {
			$keep[ $i ] = $rel;
		} else {
			$skipped[] = $name;
		}
	}
	if ( $strict && $skipped ) {
		/* translators: 1: number of files, 2: the first few names. */
		return new WP_Error( 'jb_toys', sprintf( __( 'Nothing was added. %1$d file(s) in that ZIP are not allowed in a toy: %2$s', 'jb-toybox' ), count( $skipped ), jb_toys_some( $skipped ) ) );
	}

	$written = 0;
	$total   = 0; // counted again, from what really comes out
	foreach ( $keep as $i => $rel ) {
		$stat = $z->statIndex( $i );
		// Reads no more than the size the ZIP declares for this file.
		$data = 0 === (int) $stat['size'] ? '' : @$z->getFromIndex( $i ); // phpcs:ignore WordPress.PHP.NoSilencedErrors -- checked on the next line.
		if ( false === $data || strlen( $data ) !== (int) $stat['size'] || crc32( $data ) !== (int) $stat['crc'] ) {
			return $damaged;
		}
		$total += strlen( $data );
		if ( $total > JB_TOYS_MAX_BYTES ) {
			return $too_big;
		}
		$target = $dest . '/' . $rel;
		wp_mkdir_p( dirname( $target ) );
		if ( strlen( $data ) !== @file_put_contents( $target, $data ) ) { // phpcs:ignore WordPress
			return new WP_Error( 'jb_toys', __( 'A file could not be saved, so nothing was added. The disk may be full, or two files may share a name.', 'jb-toybox' ) );
		}
		$written++;
	}
	return $written;
}

/**
 * Every file under a folder with its fingerprint, to tell whether two versions are the same.
 *
 * @param string $dir The folder.
 * @return array<string, string>
 */
function jb_toys_fingerprint( $dir ) {
	$out = array();
	foreach ( new RecursiveIteratorIterator( new RecursiveDirectoryIterator( $dir, FilesystemIterator::SKIP_DOTS ) ) as $file ) {
		$out[ substr( $file->getPathname(), strlen( $dir ) ) ] = hash_file( 'sha256', $file->getPathname() );
	}
	ksort( $out );
	return $out;
}

/**
 * Whether a script has added enough for one day: too many new versions of this toy, or of all toys together. It
 * goes by the folders' own dates, so versions added on the admin screen count too.
 *
 * @param string $slug The toy's name.
 * @return bool
 */
function jb_toys_daily_done( $slug ) {
	$home     = jb_toys_base()['dir'];
	$since    = time() - DAY_IN_SECONDS;
	$all      = 0;
	$this_one = 0;
	foreach ( jb_toys_all() as $name => $versions ) {
		foreach ( $versions as $v ) {
			if ( filemtime( "$home/$name/v$v" ) > $since ) {
				$all++;
				$this_one += (string) $name === $slug ? 1 : 0;
			}
		}
	}
	return $this_one >= JB_TOYS_MAX_DAILY || $all >= JB_TOYS_MAX_ALL;
}

/**
 * Adds a version of a toy, from a ZIP or a single page. The one way in, for the admin screen and for scripts.
 *
 * Files are put together in a hidden folder first and then renamed into place. The rename can't land on a version
 * that exists, so a version is never half there, never overwritten, and two uploads at once get two numbers.
 *
 * @param string $slug The toy's name, already checked.
 * @param array  $from 'zip' (a file's path) or 'html' (a page).
 * @param array  $opts 'strict': refuse a ZIP with anything not allowed. 'reuse': when nothing changed since the
 *                     newest version, return that one. 'limit': stop at the daily limits.
 * @return array{version: int, created: bool, skipped: string[]}|WP_Error
 */
function jb_toys_add_version( $slug, $from, $opts = array() ) {
	$opts     = $opts + array( 'strict' => false, 'reuse' => false, 'limit' => false );
	$home     = jb_toys_base()['dir'];
	$incoming = "$home/.incoming";
	$stage    = $incoming . '/' . bin2hex( random_bytes( 12 ) );
	$no_room  = new WP_Error( 'jb_toys_disk', __( 'Could not make the folder for this version. Check that the uploads folder can be written to.', 'jb-toybox' ) );
	if ( ! wp_mkdir_p( $stage ) ) {
		return $no_room;
	}
	// "finally" below cleans up, except when PHP stops on a fatal error or a time limit; this covers those. If the
	// server kills PHP outright, the next upload clears what was left, once it is an hour old.
	register_shutdown_function( 'jb_toys_remove_dir', $stage );
	foreach ( (array) glob( "$incoming/*", GLOB_ONLYDIR ) as $old ) {
		if ( filemtime( $old ) < time() - HOUR_IN_SECONDS ) {
			jb_toys_remove_dir( $old );
		}
	}

	$lock = null;
	try {
		$skipped = array();
		if ( isset( $from['zip'] ) ) {
			$result = jb_toys_unpack( $from['zip'], $stage, $skipped, $opts['strict'] );
		} else {
			$result = false !== file_put_contents( "$stage/index.html", $from['html'] ) ? 1 : 0; // phpcs:ignore WordPress.WP.AlternativeFunctions
		}
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		if ( ! $result || '' === jb_toys_page_in( $stage ) ) {
			return new WP_Error( 'jb_toys', __( 'No page was found to open. A toy needs an index.html (or another .html page) at the top of its folder.', 'jb-toybox' ) );
		}

		// One upload at a time from here, so copies of the same upload are recognised and the daily count is right.
		$lock = @fopen( "$incoming/lock", 'c' ); // phpcs:ignore WordPress
		if ( ! ( $lock && flock( $lock, LOCK_EX ) ) && $opts['limit'] ) {
			return $no_room;
		}
		$versions = jb_toy_versions( $slug );
		$newest   = $versions ? max( $versions ) : 0;
		if ( $opts['reuse'] && $newest && jb_toys_fingerprint( $stage ) === jb_toys_fingerprint( "$home/$slug/v$newest" ) ) {
			return array( 'version' => $newest, 'created' => false, 'skipped' => $skipped );
		}
		if ( $opts['limit'] && jb_toys_daily_done( $slug ) ) {
			return new WP_Error( 'jb_toys_daily', 'Too many new versions today, of this toy or in all. Try again tomorrow, or use Posts → Toy files.' );
		}
		if ( ! wp_mkdir_p( "$home/$slug" ) ) {
			return $no_room;
		}
		for ( $version = $newest + 1; $version <= $newest + 50; $version++ ) {
			if ( file_exists( "$home/$slug/v$version" ) ) {
				continue;
			}
			if ( @rename( $stage, "$home/$slug/v$version" ) ) { // phpcs:ignore WordPress
				return array( 'version' => $version, 'created' => true, 'skipped' => $skipped );
			}
			clearstatcache();
			if ( ! file_exists( "$home/$slug/v$version" ) ) {
				break; // not a lost race: the folder can't be written to
			}
		}
		@rmdir( "$home/$slug" ); // phpcs:ignore WordPress -- only goes when it's empty
		return $no_room;
	} finally {
		jb_toys_remove_dir( $stage );
		if ( $lock ) {
			fclose( $lock ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		}
	}
}

/**
 * Makes a toy the Play link of the post with its name, and says on the post that there is a new version.
 *
 * @param string $slug    The toy's name.
 * @param int    $version The version just added.
 * @return WP_Post|null The post, or null when none has that name.
 */
function jb_toys_link_post( $slug, $version ) {
	$post = get_page_by_path( $slug, OBJECT, 'post' );
	if ( ! $post ) {
		return null;
	}
	update_post_meta( $post->ID, 'toy_play_url', '/play/' . sanitize_title( $slug ) . '/' ); // a path, so it survives a push to another domain
	jb_toys_mark_updated( $post->ID, $version );
	return $post;
}

/**
 * Says on a post that its toy has a new version: which one, and today's date.
 *
 * @param int $post_id The post.
 * @param int $version The version just added. The first one isn't an update.
 */
function jb_toys_mark_updated( $post_id, $version ) {
	if ( $version > 1 ) {
		update_post_meta( $post_id, 'toy_updated', current_time( 'Y-m-d' ) );
		update_post_meta( $post_id, 'toy_version', (string) $version );
	}
}

/**
 * Who may add toys: administrators who can already post unfiltered HTML (a toy runs its own code on this site).
 *
 * @return bool
 */
function jb_toys_can() {
	return current_user_can( 'manage_options' ) && current_user_can( 'unfiltered_html' );
}

/**
 * The upload: a new version folder from a ZIP or a pasted page, optionally made the Play link of a post.
 */
function jb_toys_handle_upload() {
	if ( ! jb_toys_can() ) {
		wp_die( esc_html__( 'Only administrators can add toys.', 'jb-toybox' ), '', array( 'response' => 403 ) );
	}
	check_admin_referer( 'jb_toy_upload' );

	$back = admin_url( 'edit.php?page=jb-toy-files' );
	$say  = function ( $kind, $text ) use ( $back ) {
		set_transient( 'jb_toy_notice_' . get_current_user_id(), array( $kind, $text ), 120 );
		wp_safe_redirect( $back );
		exit;
	};

	// phpcs:disable WordPress.Security.NonceVerification -- checked above.
	$slug  = sanitize_title( wp_unslash( isset( $_POST['jb_toy_slug'] ) ? (string) $_POST['jb_toy_slug'] : '' ) );
	$paste = trim( wp_unslash( isset( $_POST['jb_toy_html'] ) ? (string) $_POST['jb_toy_html'] : '' ) );
	$file  = isset( $_FILES['jb_toy_zip'] ) && is_array( $_FILES['jb_toy_zip'] ) ? $_FILES['jb_toy_zip'] : null;
	$play  = ! empty( $_POST['jb_toy_play'] );
	// phpcs:enable

	if ( '' === $slug ) {
		$say( 'error', __( 'Give the toy a name first, such as price-the-lemonade.', 'jb-toybox' ) );
	}
	$has_zip = $file && ! empty( $file['tmp_name'] ) && UPLOAD_ERR_OK === (int) $file['error'] && is_uploaded_file( $file['tmp_name'] );
	if ( $file && ! empty( $file['name'] ) && ! $has_zip ) {
		$say( 'error', __( 'The ZIP did not arrive. It may be larger than this server accepts.', 'jb-toybox' ) );
	}
	if ( ! $has_zip && '' === $paste ) {
		$say( 'error', __( 'Choose a ZIP of the toy\'s folder, or paste a one-page toy.', 'jb-toybox' ) );
	}

	$result = jb_toys_add_version( $slug, $has_zip ? array( 'zip' => $file['tmp_name'] ) : array( 'html' => $paste ) );
	if ( is_wp_error( $result ) ) {
		$say( 'error', $result->get_error_message() );
	}
	$version = $result['version'];
	$skipped = $result['skipped'];

	$url  = jb_toy_url( $slug, $version );
	$text = sprintf( /* translators: 1: toy name, 2: version, 3: address. */ __( 'Added %1$s v%2$d: %3$s', 'jb-toybox' ), $slug, $version, $url );
	if ( $skipped ) {
		/* translators: %d: number of files. */
		$text .= ' ' . sprintf( _n( '(%d file was left out because its type is not allowed.)', '(%d files were left out because their types are not allowed.)', count( $skipped ), 'jb-toybox' ), count( $skipped ) );
		/* translators: %s: the first few names. */
		$text .= ' ' . sprintf( __( 'Left out: %s.', 'jb-toybox' ), jb_toys_some( $skipped ) );
	}
	if ( $play ) {
		$post = jb_toys_link_post( $slug, $version );
		if ( $post ) {
			/* translators: %s: post title. */
			$text .= ' ' . sprintf( __( 'It is now the Play link of "%s".', 'jb-toybox' ), get_the_title( $post ) );
		} else {
			$text .= ' ' . __( 'No post has that name, so no Play link was changed.', 'jb-toybox' );
		}
	}
	$say( 'success', $text );
}
add_action( 'admin_post_jb_toy_upload', 'jb_toys_handle_upload' );

/**
 * Posts → Toy files.
 */
function jb_toys_menu() {
	add_submenu_page( 'edit.php', __( 'Toy files', 'jb-toybox' ), __( 'Toy files', 'jb-toybox' ), 'manage_options', 'jb-toy-files', 'jb_toys_page' );
}
add_action( 'admin_menu', 'jb_toys_menu' );

/**
 * The page: what's there, and a form to add a toy or a new version.
 */
function jb_toys_page() {
	if ( ! jb_toys_can() ) {
		wp_die( esc_html__( 'Only administrators can add toys.', 'jb-toybox' ) );
	}
	$notice = get_transient( 'jb_toy_notice_' . get_current_user_id() );
	delete_transient( 'jb_toy_notice_' . get_current_user_id() );
	$toys = jb_toys_all();
	?>
<div class="wrap">
	<h1><?php esc_html_e( 'Toy files', 'jb-toybox' ); ?></h1>
	<p><?php esc_html_e( 'Small toys that run in the browser, served from this site. Every upload is a new version (v1, v2 and so on) and old versions never change, so an article that embeds v1 keeps showing v1.', 'jb-toybox' ); ?></p>
	<?php if ( is_array( $notice ) ) : ?>
	<div class="notice notice-<?php echo 'error' === $notice[0] ? 'error' : 'success'; ?>"><p><?php echo esc_html( $notice[1] ); ?></p></div>
	<?php endif; ?>

	<h2><?php esc_html_e( 'Add a toy, or a new version', 'jb-toybox' ); ?></h2>
	<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" enctype="multipart/form-data">
		<input type="hidden" name="action" value="jb_toy_upload">
		<?php wp_nonce_field( 'jb_toy_upload' ); ?>
		<table class="form-table" role="presentation">
			<tr>
				<th scope="row"><label for="jb_toy_slug"><?php esc_html_e( 'Name', 'jb-toybox' ); ?></label></th>
				<td>
					<input type="text" class="regular-text code" id="jb_toy_slug" name="jb_toy_slug" list="jb_toy_names" required placeholder="price-the-lemonade">
					<datalist id="jb_toy_names"><?php foreach ( array_keys( $toys ) as $name ) : ?><option value="<?php echo esc_attr( $name ); ?>"><?php endforeach; ?></datalist>
					<p class="description"><?php esc_html_e( 'Lowercase with dashes. Use the same name as the toy\'s post to link them. An existing name gets a new version.', 'jb-toybox' ); ?></p>
				</td>
			</tr>
			<tr>
				<th scope="row"><label for="jb_toy_zip"><?php esc_html_e( 'ZIP of the toy\'s folder', 'jb-toybox' ); ?></label></th>
				<td>
					<input type="file" id="jb_toy_zip" name="jb_toy_zip" accept=".zip,application/zip">
					<p class="description">
						<?php
						/* translators: %s: maximum upload size. */
						echo esc_html( sprintf( __( 'Needs an index.html at the top. Only web files are kept (HTML, scripts, styles, images, fonts, sound, video, data). Largest upload: %s.', 'jb-toybox' ), size_format( wp_max_upload_size() ) ) );
						?>
					</p>
				</td>
			</tr>
			<tr>
				<th scope="row"><label for="jb_toy_html"><?php esc_html_e( 'Or paste a one-page toy', 'jb-toybox' ); ?></label></th>
				<td><textarea class="large-text code" rows="8" id="jb_toy_html" name="jb_toy_html" placeholder="&lt;!doctype html&gt;…"></textarea></td>
			</tr>
			<tr>
				<th scope="row"><?php esc_html_e( 'Play link', 'jb-toybox' ); ?></th>
				<td><label><input type="checkbox" name="jb_toy_play" value="1" checked> <?php esc_html_e( 'Point the Play link of the post with the same name at /play/<name>/, which always opens the newest version', 'jb-toybox' ); ?></label></td>
			</tr>
		</table>
		<?php submit_button( __( 'Upload as a new version', 'jb-toybox' ) ); ?>
	</form>

	<h2><?php esc_html_e( 'Toys on this site', 'jb-toybox' ); ?></h2>
	<?php if ( ! $toys ) : ?>
	<p><?php esc_html_e( 'None yet.', 'jb-toybox' ); ?></p>
	<?php else : ?>
	<table class="widefat striped">
		<thead><tr><th><?php esc_html_e( 'Name', 'jb-toybox' ); ?></th><th><?php esc_html_e( 'Versions', 'jb-toybox' ); ?></th><th><?php esc_html_e( 'Post', 'jb-toybox' ); ?></th><th><?php esc_html_e( 'To embed the newest in an article', 'jb-toybox' ); ?></th></tr></thead>
		<tbody>
		<?php
		foreach ( $toys as $name => $versions ) :
			$post   = get_page_by_path( $name, OBJECT, 'post' );
			$newest = $versions ? (int) end( $versions ) : 0;
			?>
			<tr>
				<td><code><?php echo esc_html( $name ); ?></code></td>
				<td>
					<?php
					foreach ( $versions as $v ) {
						$url = jb_toy_url( $name, $v );
						echo $url ? '<a href="' . esc_url( $url ) . '" target="_blank" rel="noopener">v' . (int) $v . '</a> ' : 'v' . (int) $v . ' ';
					}
					?>
				</td>
				<td><?php echo $post ? '<a href="' . esc_url( get_edit_post_link( $post ) ) . '">' . esc_html( get_the_title( $post ) ) . '</a>' : '&mdash;'; ?></td>
				<td><code>[game name="<?php echo esc_attr( $post ? get_the_title( $post ) : $name ); ?>" toy="<?php echo esc_attr( $name ); ?>" version="<?php echo (int) $newest; ?>"]</code></td>
			</tr>
		<?php endforeach; ?>
		</tbody>
	</table>
	<?php endif; ?>
</div>
	<?php
}

/*
 * Uploads from a script
 *
 * Off unless wp-config.php says define( 'JB_TOY_UPLOADS', true ). Then POST /wp-json/jb/v1/toys/<name>, with the
 * ZIP as the body or as a form file called "file", adds a new version of a toy that is already here. Browser-Games
 * uses it (tools/upload.js there).
 *
 * It takes an application password of a user whose role is Toy uploader, over HTTPS, and nothing else: not a
 * signed-in browser, and not an administrator's password. That role can't open any admin screen or use any other
 * REST address, and its application passwords work for this one only. It can't start a new toy.
 *
 * To take a password back, revoke it BEFORE removing the line from wp-config.php. While uploads are off the
 * password doesn't work, but WordPress also hides the list to revoke it from, and it would work again if the line came
 * back. If the line is already gone, delete the user.
 *
 * What this can't prevent: a toy's code runs on this site's own domain. Someone with that password could put up a
 * version whose script acts as an administrator who opens it while signed in. Treat the password as a powerful one.
 */

/**
 * Whether scripts may upload.
 *
 * @return bool
 */
function jb_toys_api_on() {
	return defined( 'JB_TOY_UPLOADS' ) && true === JB_TOY_UPLOADS;
}

/**
 * The Toy uploader role, with one capability. It exists only while uploads are on, and jb_toys_role_unsaved()
 * keeps it out of the database, so turning uploads off leaves its users with no rights at all.
 *
 * @param WP_Roles $roles The site's roles.
 */
function jb_toys_role( $roles ) {
	if ( ! jb_toys_api_on() ) {
		return;
	}
	$caps                                = array( JB_TOYS_CAP => true );
	$name                                = 'Toy uploader';
	$roles->roles[ JB_TOYS_ROLE ]        = array( 'name' => $name, 'capabilities' => $caps );
	$roles->role_objects[ JB_TOYS_ROLE ] = new WP_Role( JB_TOYS_ROLE, $caps );
	$roles->role_names[ JB_TOYS_ROLE ]   = $name;
}
add_action( 'wp_roles_init', 'jb_toys_role' );

/**
 * Leaves the Toy uploader role out when WordPress saves the roles. It saves the whole list whenever a plugin adds
 * a role or a capability, and would otherwise save this one with it.
 *
 * @param mixed $roles The roles about to be saved.
 * @return mixed
 */
function jb_toys_role_unsaved( $roles ) {
	if ( is_array( $roles ) ) {
		unset( $roles[ JB_TOYS_ROLE ] );
	}
	return $roles;
}
add_filter( 'pre_update_option_' . $GLOBALS['wpdb']->get_blog_prefix() . 'user_roles', 'jb_toys_role_unsaved', PHP_INT_MAX );

/**
 * Whether a user is a Toy uploader. Reads what is saved on the user, so it still knows one while uploads are off.
 *
 * @param WP_User $user The user.
 * @return bool
 */
function jb_toys_is_uploader( $user ) {
	return $user instanceof WP_User && ! empty( $user->caps[ JB_TOYS_ROLE ] );
}

/**
 * A Toy uploader's application passwords stop working while uploads are off, and never work for XML-RPC.
 *
 * @param bool    $available Whether the user may use them.
 * @param WP_User $user      The user.
 * @return bool
 */
function jb_toys_app_passwords( $available, $user ) {
	if ( jb_toys_is_uploader( $user ) && ( ! jb_toys_api_on() || ( defined( 'XMLRPC_REQUEST' ) && XMLRPC_REQUEST ) ) ) {
		return false;
	}
	return $available;
}
add_filter( 'wp_is_application_passwords_available_for_user', 'jb_toys_app_passwords', 10, 2 );

/**
 * Keeps a Toy uploader to the upload address. WordPress lets any user change their own profile and make themselves
 * more application passwords over REST, which would let a stolen password outlive being revoked.
 *
 * @param mixed           $result  A response, when something already answered.
 * @param WP_REST_Server  $server  The server.
 * @param WP_REST_Request $request The request.
 * @return mixed
 */
function jb_toys_fence( $result, $server, $request ) {
	if ( jb_toys_is_uploader( wp_get_current_user() ) && ! preg_match( '#^/jb/v1/toys/[^/]+$#D', $request->get_route() ) ) {
		return new WP_Error( 'jb_toys_forbidden', 'This account can only upload toys.', array( 'status' => 403 ) );
	}
	return $result;
}
add_filter( 'rest_pre_dispatch', 'jb_toys_fence', PHP_INT_MAX, 3 );

/**
 * Keeps a Toy uploader out of wp-admin, admin-ajax.php and admin-post.php. WordPress lets any signed-in user open
 * authorize-application.php, where they could make themselves another application password.
 */
function jb_toys_no_admin() {
	if ( jb_toys_is_uploader( wp_get_current_user() ) ) {
		wp_die( 'This account can only upload toys.', '', array( 'response' => 403 ) );
	}
}
add_action( 'admin_init', 'jb_toys_no_admin', PHP_INT_MIN );

/**
 * The address, only while uploads are on.
 */
function jb_toys_routes() {
	if ( ! jb_toys_api_on() ) {
		return;
	}
	register_rest_route(
		'jb/v1',
		'/toys/(?P<name>[^/]+)',
		array(
			'methods'             => 'POST',
			'callback'            => 'jb_toys_api_upload',
			'permission_callback' => 'jb_toys_api_can',
			'show_in_index'       => false,
		)
	);
}
add_action( 'rest_api_init', 'jb_toys_routes' );

/**
 * Who may upload from a script: a user with the upload capability, signed in with an application password over HTTPS.
 *
 * @return true|WP_Error
 */
function jb_toys_api_can() {
	if ( ! is_user_logged_in() ) {
		return new WP_Error( 'jb_toys_signin', 'Sign in with an application password.', array( 'status' => 401 ) );
	}
	if ( ! is_ssl() || ! rest_get_authenticated_app_password() || ! current_user_can( JB_TOYS_CAP ) ) {
		return new WP_Error( 'jb_toys_forbidden', 'This account cannot upload toys.', array( 'status' => 403 ) );
	}
	return true;
}

/**
 * Adds a version from a script's ZIP.
 *
 * @param WP_REST_Request $request The request.
 * @return WP_REST_Response|WP_Error
 */
function jb_toys_api_upload( $request ) {
	$fail = function ( $status, $code, $text ) {
		return new WP_Error( $code, $text, array( 'status' => $status ) );
	};
	$slug = (string) $request->get_url_params()['name']; // from the address only, never a field in the body
	if ( strlen( $slug ) > 80 || ! preg_match( '/^[a-z0-9]+(-[a-z0-9]+)*$/D', $slug ) ) {
		return $fail( 400, 'jb_toys_name', 'A toy\'s name is lowercase letters, numbers and single dashes.' );
	}
	if ( ! jb_toy_versions( $slug ) ) {
		return $fail( 404, 'jb_toys_unknown', 'There is no toy with that name. Add its first version in Posts → Toy files.' );
	}

	$files = $request->get_file_params();
	$file  = isset( $files['file'] ) && is_array( $files['file'] ) ? $files['file'] : null;
	$own   = '';
	try {
		if ( $file ) {
			if ( ! is_string( $file['tmp_name'] ) || UPLOAD_ERR_OK !== $file['error'] || ! is_uploaded_file( $file['tmp_name'] ) ) {
				return $fail( 400, 'jb_toys_file', 'The ZIP did not arrive. It may be larger than this server accepts.' );
			}
			$zip = $file['tmp_name'];
		} else {
			$body = (string) $request->get_body();
			if ( '' === $body ) {
				return $fail( 400, 'jb_toys_file', 'Send the toy\'s ZIP. If you did, it may be larger than this server accepts.' );
			}
			$own = (string) @tempnam( get_temp_dir(), 'jbtoy' ); // phpcs:ignore WordPress
			if ( '' === $own || strlen( $body ) !== @file_put_contents( $own, $body ) ) { // phpcs:ignore WordPress
				return $fail( 500, 'jb_toys_disk', 'The ZIP could not be saved.' );
			}
			$zip = $own;
		}
		if ( filesize( $zip ) > JB_TOYS_MAX_ZIP ) {
			return $fail( 413, 'jb_toys_size', sprintf( 'The largest ZIP this takes is %d MB.', JB_TOYS_MAX_ZIP / 1048576 ) );
		}
		$added = jb_toys_add_version( $slug, array( 'zip' => $zip ), array( 'strict' => true, 'reuse' => true, 'limit' => true ) );
	} catch ( Throwable $e ) {
		return $fail( 500, 'jb_toys_error', 'The upload failed, and nothing was added.' );
	} finally {
		if ( '' !== $own ) {
			@unlink( $own ); // phpcs:ignore WordPress
		}
	}
	if ( is_wp_error( $added ) ) {
		$status = array( 'jb_toys_disk' => 500, 'jb_toys_daily' => 429 );
		return $fail( $status[ $added->get_error_code() ] ?? 422, $added->get_error_code(), $added->get_error_message() );
	}

	// Play already opens the new version in any post that links to /play/<name>/, so those posts say so. The post's
	// own name may differ (Beat Drop plays drop-machine).
	if ( $added['created'] ) {
		$posts = get_posts(
			array(
				'post_type'   => 'post',
				'post_status' => array( 'publish', 'future', 'draft', 'pending', 'private' ),
				'meta_key'    => 'toy_play_url', // phpcs:ignore WordPress.DB.SlowDBQuery -- once per upload.
				'meta_value'  => "/play/$slug/", // phpcs:ignore WordPress.DB.SlowDBQuery
				'numberposts' => -1,
				'fields'      => 'ids',
			)
		);
		$newest = max( jb_toy_versions( $slug ) ); // which another upload may have added a moment ago
		foreach ( $posts as $id ) {
			jb_toys_mark_updated( $id, $newest );
		}
	}
	return new WP_REST_Response(
		array(
			'name'    => $slug,
			'version' => $added['version'],
			'created' => $added['created'],
			'url'     => jb_toy_url( $slug, $added['version'] ),
		),
		$added['created'] ? 201 : 200
	);
}
