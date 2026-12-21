<?php
/**
 * The checks for jb-toy-files.php. Run by tests/toy-uploads.sh, which builds a throwaway site for them.
 * ONLY=admin runs just the admin screen's checks, which also pass on the plugin as it was before uploads from scripts.
 */

if ( 'cli' !== PHP_SAPI || ! getenv( 'TOY_ROOT' ) ) {
	exit( "Run tests/toy-uploads.sh\n" );
}
$site  = getenv( 'TOY_SITE' );
$toys  = getenv( 'TOY_ROOT' ) . '/wp-content/uploads/toys';
$work  = getenv( 'TOY_WORK' );
$fails = 0;

function check( $what, $ok, $more = '' ) {
	global $fails;
	$fails += $ok ? 0 : 1;
	echo ( $ok ? 'ok    ' : 'FAIL  ' ) . $what . ( $ok || '' === $more ? '' : "\n      " . $more ) . "\n";
}

function handle( $url, $o = array() ) {
	$c = curl_init( 0 === strpos( $url, 'http' ) ? $url : getenv( 'TOY_SITE' ) . $url );
	curl_setopt_array( $c, $o + array( CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 60 ) );
	return $c;
}

function call( $url, $o = array() ) {
	$c    = handle( $url, $o );
	$body = (string) curl_exec( $c );
	return array( 'status' => curl_getinfo( $c, CURLINFO_RESPONSE_CODE ), 'body' => $body, 'json' => json_decode( $body, true ), 'to' => curl_getinfo( $c, CURLINFO_REDIRECT_URL ) );
}

function options( $zip, $auth = null, $headers = array() ) {
	$auth = null === $auth ? getenv( 'TOY_BOT' ) : $auth;
	$type = is_array( $zip ) ? array() : array( 'Content-Type: application/zip' ); // curl writes a form's own
	$o    = array( CURLOPT_POST => true, CURLOPT_POSTFIELDS => $zip, CURLOPT_HTTPHEADER => array_merge( $type, array( 'Expect:' ), $headers ) );
	return $auth ? $o + array( CURLOPT_USERPWD => $auth ) : $o;
}

function upload( $name, $zip, $auth = null, $headers = array() ) {
	return call( "/wp-json/jb/v1/toys/$name", options( $zip, $auth, $headers ) );
}

/** A ZIP's bytes. A value may be array( contents, unix mode ). */
function zip( $entries, $edit = null ) {
	global $work;
	$path = tempnam( $work, 'z' );
	$z    = new ZipArchive();
	$z->open( $path, ZipArchive::OVERWRITE );
	foreach ( $entries as $name => $data ) {
		$z->addFromString( $name, is_array( $data ) ? $data[0] : $data );
		if ( is_array( $data ) ) {
			$z->setExternalAttributesName( $name, ZipArchive::OPSYS_UNIX, $data[1] << 16 );
		}
	}
	$z->close();
	$bytes = file_get_contents( $path );
	unlink( $path );
	return $bytes;
}

/**
 * A ZIP whose last entry claims a zip64 size, for sizes ZipArchive won't write. Read back by PHP, one of 2^63 or
 * more is negative.
 */
function zip64( $files, $claim ) {
	$out  = '';
	$list = '';
	$n    = 0;
	foreach ( $files + array( 'z.txt' => 'x' ) as $name => $data ) {
		$last  = ++$n > count( $files );
		$body  = $last ? $data : gzdeflate( $data, 9 );
		$how   = $last ? 0 : 8;
		$size  = $last ? 0xFFFFFFFF : strlen( $data );
		$extra = $last ? pack( 'vvPP', 1, 16, $claim, strlen( $body ) ) : '';
		$at    = strlen( $out );
		$out  .= pack( 'VvvvvvVVVvv', 0x04034b50, 45, 0, $how, 0, 0x21, crc32( $data ), $last ? 0xFFFFFFFF : strlen( $body ), $size, strlen( $name ), strlen( $extra ) ) . $name . $extra . $body;
		$extra = $last ? pack( 'vvP', 1, 8, $claim ) : '';
		$list .= pack( 'VvvvvvvVVVvvvvvVV', 0x02014b50, 45, 45, 0, $how, 0, 0x21, crc32( $data ), strlen( $body ), $size, strlen( $name ), strlen( $extra ), 0, 0, 0, 0, $at ) . $name . $extra;
	}
	return $out . $list . pack( 'VvvvvVVv', 0x06054b50, 0, 0, $n, $n, strlen( $list ), strlen( $out ), 0 );
}

/** The most that is unpacked at any moment while an upload runs, in bytes, and its answer. */
function peak( $name, $zip ) {
	global $toys;
	$m    = curl_multi_init();
	$c    = handle( "/wp-json/jb/v1/toys/$name", options( $zip ) );
	$peak = 0;
	curl_multi_add_handle( $m, $c );
	do {
		curl_multi_exec( $m, $on );
		usleep( 5000 );
		clearstatcache();
		$peak = max( $peak, array_sum( array_map( function ( $f ) {
			return (int) @filesize( $f );
		}, glob( "$toys/.incoming/*/*" ) ) ) );
	} while ( $on );
	return array( $peak, curl_getinfo( $c, CURLINFO_RESPONSE_CODE ), curl_multi_getcontent( $c ) );
}

function versions( $toy ) {
	global $toys;
	$v = array_map( 'basename', glob( "$toys/$toy/v*" ) );
	natsort( $v );
	return implode( ' ', $v );
}

function meta( $slug, $key ) {
	$db = mysqli_connect( '127.0.0.1', 'root', '', 'toys', (int) ( getenv( 'DBPORT' ) ?: 8932 ) );
	$r  = $db->query( "SELECT meta_value FROM wp_postmeta m JOIN wp_posts p ON p.ID = m.post_id WHERE p.post_name = '$slug' AND meta_key = '$key'" )->fetch_row();
	return $r ? $r[0] : '';
}

$page = function ( $text ) {
	return array( 'index.html' => "<!doctype html>$text", 'js/game.js' => "/* $text */" );
};

if ( 'admin' !== getenv( 'ONLY' ) ) {

	echo "Uploading\n";
	$r = upload( 'test-toy', zip( $page( 'two' ) ) );
	check( 'a new version, 201', 201 === $r['status'] && 2 === $r['json']['version'] && true === $r['json']['created'], $r['body'] );
	check( 'its files are there', '<!doctype html>two' === @file_get_contents( "$toys/test-toy/v2/index.html" ) && is_file( "$toys/test-toy/v2/js/game.js" ) );
	check( 'v1 is untouched', "<!doctype html>first\n" === file_get_contents( "$toys/test-toy/v1/index.html" ) );
	check( 'the post shows the new version', '2' === meta( 'test-toy', 'toy_version' ) && '' !== meta( 'test-toy', 'toy_updated' ) );
	check( 'so does a post with another name that plays it', '2' === meta( 'other-name', 'toy_version' ) );
	$r = upload( 'test-toy', zip( $page( 'three' ) ) );
	check( 'the next one is v3', 201 === $r['status'] && 3 === $r['json']['version'], $r['body'] );
	$r = upload( 'test-toy', zip( $page( 'three' ) ) );
	check( 'the same files again: 200, still v3', 200 === $r['status'] && 3 === $r['json']['version'] && false === $r['json']['created'] && 'v1 v2 v3' === versions( 'test-toy' ), $r['body'] );
	$r = call( '/play/test-toy/' );
	check( '/play/ opens v3', 302 === $r['status'] && false !== strpos( $r['to'], '/toys/test-toy/v3/index.html' ), $r['to'] );
	file_put_contents( "$work/f.zip", zip( array( 'wrapped/index.html' => 'form' ) ) );
	$r = upload( 'second-toy', array( 'file' => new CURLFile( "$work/f.zip", 'application/zip', 'f.zip' ), 'name' => 'test-toy' ) );
	check( 'as a form file; a "name" field can\'t redirect it', 201 === $r['status'] && 'second-toy' === $r['json']['name'] && is_file( "$toys/second-toy/v2/index.html" ), $r['body'] );
	check( 'a post whose Play link goes elsewhere is left alone', '' === meta( 'second-toy', 'toy_version' ) && 'https://example.com/' === meta( 'second-toy', 'toy_play_url' ) );

	echo "Who may\n";
	$z = zip( $page( 'who' ) );
	foreach ( array(
		'nobody signed in: 401'                 => array( '', 401, array() ),
		'a wrong password: 401'                 => array( 'bot:nope', 401, array() ),
		'the account password: 401'             => array( 'bot:bot-pass', 401, array() ),
		'an editor: 403'                        => array( getenv( 'TOY_ED' ), 403, array() ),
		'an administrator\'s app password: 403' => array( getenv( 'TOY_BOSS' ), 403, array() ),
		'plain HTTP: 401'                       => array( getenv( 'TOY_BOT' ), 401, array( 'X-Test-Plain: 1' ) ),
	) as $what => $t ) {
		$r = upload( 'test-toy', $z, $t[0], $t[2] );
		check( $what, $t[1] === $r['status'], $r['status'] . ' ' . $r['body'] );
	}
	$r = upload( 'test-toy', $z, getenv( 'TOY_BOSS' ), array( 'X-Test-Off: 1' ) );
	check( 'uploads off: no such address, even for an administrator', 404 === $r['status'] && 'rest_no_route' === $r['json']['code'], $r['body'] );
	$r = call( '/wp-json/wp/v2/users/me', array( CURLOPT_USERPWD => getenv( 'TOY_BOT' ), CURLOPT_HTTPHEADER => array( 'X-Test-Off: 1' ) ) );
	check( 'uploads off: the uploader\'s password signs nobody in', 401 === $r['status'], $r['body'] );
	check( 'GET does nothing', 404 === call( '/wp-json/jb/v1/toys/test-toy', array( CURLOPT_USERPWD => getenv( 'TOY_BOT' ) ) )['status'] );
	check( 'none of those added anything', 'v1 v2 v3' === versions( 'test-toy' ), versions( 'test-toy' ) );

	echo "What else the uploader's password opens\n";
	$as = array( CURLOPT_USERPWD => getenv( 'TOY_BOT' ) );
	foreach ( array( '/wp/v2/users/me', '/wp/v2/posts', '/wp/v2/users/me/application-passwords', '/' ) as $route ) {
		$r = call( "/wp-json$route", $as );
		check( "GET $route: 403", 403 === $r['status'] && 'jb_toys_forbidden' === $r['json']['code'], $r['status'] . ' ' . substr( $r['body'], 0, 200 ) );
	}
	$r = call( '/wp-json/wp/v2/users/me/application-passwords', $as + array( CURLOPT_POSTFIELDS => array( 'name' => 'spare' ) ) );
	check( 'can\'t make itself another password', 403 === $r['status'], $r['body'] );
	$r = call( '/wp-json/batch/v1', $as + array( CURLOPT_HTTPHEADER => array( 'Content-Type: application/json' ), CURLOPT_POSTFIELDS => '{"requests":[{"path":"/wp/v2/users/me","method":"POST","body":{"email":"x@example.com"}}]}' ) );
	check( 'can\'t go around through a batch', 403 === $r['status'], $r['body'] );
	list( $u, $p ) = explode( ':', getenv( 'TOY_BOT' ), 2 );
	$xml           = "<?xml version='1.0'?><methodCall><methodName>wp.getUsersBlogs</methodName><params><param><value><string>%s</string></value></param><param><value><string>%s</string></value></param></params></methodCall>";
	check( 'not over XML-RPC', false !== strpos( call( '/xmlrpc.php', array( CURLOPT_HTTPHEADER => array( 'Content-Type: text/xml' ), CURLOPT_POSTFIELDS => sprintf( $xml, $u, $p ) ) )['body'], 'faultCode' ) );
	list( $u, $p ) = explode( ':', getenv( 'TOY_BOSS' ), 2 );
	check( '(an administrator\'s still works there)', false !== strpos( call( '/xmlrpc.php', array( CURLOPT_HTTPHEADER => array( 'Content-Type: text/xml' ), CURLOPT_POSTFIELDS => sprintf( $xml, $u, $p ) ) )['body'], 'blogid' ) );
	check( '(and everyone else\'s REST is unchanged)', 200 === call( '/wp-json/wp/v2/users/me', array( CURLOPT_USERPWD => getenv( 'TOY_ED' ) ) )['status'] && 200 === call( '/wp-json/wp/v2/posts' )['status'] );

	$cookies = "$work/botjar";
	call( '/wp-login.php', array( CURLOPT_COOKIEJAR => $cookies, CURLOPT_COOKIEFILE => $cookies, CURLOPT_COOKIE => 'wordpress_test_cookie=WP%20Cookie%20check', CURLOPT_POSTFIELDS => http_build_query( array( 'log' => 'bot', 'pwd' => 'bot-pass', 'testcookie' => 1 ) ) ) );
	file_put_contents( $cookies, preg_replace( '/^((?:#HttpOnly_)?\S+\t\S+\t\S+\t)TRUE/m', '$1FALSE', (string) file_get_contents( $cookies ) ) );
	check( '(its account password does sign in)', false !== strpos( file_get_contents( $cookies ), 'wordpress_logged_in' ) );
	// WordPress itself refuses the profile and the dashboard; the others are ours to refuse.
	foreach ( array( 'authorize-application.php?app_name=x', 'profile.php', 'index.php', 'admin-ajax.php?action=rest-nonce', 'admin-post.php?action=x' ) as $screen ) {
		$r = call( "/wp-admin/$screen", array( CURLOPT_COOKIEFILE => $cookies ) );
		check( "signed in, /wp-admin/$screen: 403", 403 === $r['status'] && ( in_array( $screen, array( 'profile.php', 'index.php' ), true ) || false !== strpos( $r['body'], 'can only upload toys' ) ), $r['status'] . ' ' . substr( strip_tags( $r['body'] ), -200 ) );
	}
	check( '(admin-ajax and admin-post are unchanged for visitors)', 400 === call( '/wp-admin/admin-ajax.php?action=x' )['status'] && 400 === call( '/wp-admin/admin-post.php?action=x' )['status'] );

	echo "The role\n";
	$wp = function ( $code ) {
		return trim( (string) shell_exec( 'wp --path=' . escapeshellarg( getenv( 'TOY_ROOT' ) ) . ' eval ' . escapeshellarg( $code ) . ' 2>/dev/null' ) );
	};
	$saved = function () {
		$db = mysqli_connect( '127.0.0.1', 'root', '', 'toys', (int) ( getenv( 'DBPORT' ) ?: 8932 ) );
		return array_keys( unserialize( $db->query( "SELECT option_value FROM wp_options WHERE option_name = 'wp_user_roles'" )->fetch_row()[0] ) );
	};
	$wp( 'add_role( "shop", "Shop", array( "read" => true ) ); get_role( "editor" )->add_cap( "sell" );' );
	check( 'another plugin saving roles doesn\'t save ours with them', in_array( 'shop', $saved(), true ) && ! in_array( 'jb_toy_uploader', $saved(), true ), implode( ' ', $saved() ) );
	check( 'and it still works after that', '1' === $wp( 'echo (int) user_can( get_user_by( "login", "bot" ), "jb_upload_toys" );' ) && '1' === $wp( 'echo (int) get_role( "editor" )->has_cap( "sell" );' ) );
	$wp( 'remove_role( "shop" );' );
	putenv( 'HTTP_X_TEST_OFF=1' ); // wp-config.php sees it as the header
	check( 'uploads off: there is no such role', '0' === $wp( 'echo (int) wp_roles()->is_role( "jb_toy_uploader" );' ) );
	$wp( 'get_user_by( "login", "bot" )->set_role( "subscriber" );' ); // what saving the user's profile does
	check( 'uploads off: giving the account another role doesn\'t wake its password', 401 === call( '/wp-json/wp/v2/users/me', array( CURLOPT_USERPWD => getenv( 'TOY_BOT' ), CURLOPT_HTTPHEADER => array( 'X-Test-Off: 1' ) ) )['status'] );
	putenv( 'HTTP_X_TEST_OFF' );
	$wp( 'get_user_by( "login", "bot" )->set_role( "jb_toy_uploader" );' );

	echo "Names\n";
	// PHP's own server, before 8.4, answers an address with a dot in it without asking WordPress.
	foreach ( array( 'Test-Toy' => 400, 'test_toy' => 400, 'test--toy' => 400, '-toy' => 400, 'test%0atoy' => 404, 'test-toy%00' => 400, '.incoming' => PHP_VERSION_ID < 80400 ? 404 : 400, '%2e%2e' => 403, '..%2ftest-toy' => 403, 'no-such-toy' => 404, str_repeat( 'a', 81 ) => 400 ) as $name => $status ) {
		$r = upload( $name, $z );
		check( substr( $name, 0, 30 ) . ": $status", $status === $r['status'], $r['status'] . ' ' . substr( $r['body'], 0, 200 ) );
	}
	check( 'no folder was made for them', 5 === count( glob( "$toys/*", GLOB_ONLYDIR ) ) && 'v1 v2 v3' === versions( 'test-toy' ) );

	echo "Bad ZIPs\n";
	$big  = zip( array( 'index.html' => 'x', 'a.txt' => str_repeat( "\0", 61 * 1024 * 1024 ) ) );
	$good = zip( array( 'index.html' => str_repeat( 'page ', 400 ), 'b.txt' => 'bbbb' ) );
	// A bomb that lies: 61 MB inside, but the central directory says 100 bytes.
	$liar = $big;
	$at   = strrpos( $liar, "PK\x01\x02" );
	$liar = substr_replace( $liar, pack( 'V', 100 ), $at + 24, 4 );
	// A stored file with one byte changed.
	$hurt = zip( array( 'index.html' => 'hello', 'b.txt' => 'bbbb' ) );
	$hurt = substr_replace( $hurt, 'X', strpos( $hurt, 'bbbb' ), 1 );
	$many = array( 'index.html' => 'x' );
	for ( $i = 0; $i < 3001; $i++ ) {
		$many[ "f$i.txt" ] = '';
	}
	$folders = array( 'index.html' => 'x' );
	for ( $i = 0; $i < 9001; $i++ ) {
		$folders[ "d$i/" ] = '';
	}
	foreach ( array(
		'out of the folder (../)'          => zip( array( 'index.html' => 'x', '../../evil.html' => 'x' ) ),
		'out of the folder, from inside'   => zip( array( 'index.html' => 'x', 'a/../../../evil.html' => 'x' ) ),
		'only ../ entries'                 => zip( array( '../index.html' => 'x' ) ),
		'an absolute path'                 => zip( array( 'index.html' => 'x', '/tmp/evil.html' => 'x' ) ),
		'backslashes'                      => zip( array( 'index.html' => 'x', '..\\..\\evil.html' => 'x' ) ),
		'a symlink'                        => zip( array( 'index.html' => 'x', 'link.txt' => array( '/etc/passwd', 0120777 ) ) ),
		'a symlink as the page'            => zip( array( 'index.html' => array( '/etc/passwd', 0120777 ) ) ),
		'a PHP file'                       => zip( array( 'index.html' => 'x', 'shell.php' => '<?php' ) ),
		'a PHP file posing as a script'    => zip( array( 'index.html' => 'x', 'shell.php.js' => '<?php' ) ),
		'a file with no type'              => zip( array( 'index.html' => 'x', 'Makefile' => 'x' ) ),
		'very deep folders'                => zip( array( 'index.html' => 'x', str_repeat( 'a/', 200 ) . 'x.js' => 'x' ) ),
		'no page'                          => zip( array( 'a.js' => 'x', 'b.js' => 'x' ) ),
		'too big unpacked (' . round( strlen( $big ) / 1024 ) . ' KB sent)' => $big,
		'too big, and lying about it'      => $liar,
		'too many files'                   => zip( $many ),
		'too many folders'                 => zip( $folders ),
		'cut short'                        => substr( $good, 0, (int) ( strlen( $good ) / 2 ) ),
		'cut short by a few bytes'         => substr( $good, 0, -30 ),
		'one byte changed'                 => $hurt,
		'a name that is a file and a folder' => zip( array( 'index.html' => 'x', 'a.js' => 'x', 'a.js/b.js' => 'x' ) ),
		'not a ZIP'                        => 'hello',
	) as $what => $bytes ) {
		$r = upload( 'test-toy', $bytes );
		check( "$what: 422", 422 === $r['status'] && 'v1 v2 v3' === versions( 'test-toy' ), $r['status'] . ' ' . substr( $r['body'], 0, 300 ) . ' ' . versions( 'test-toy' ) );
		if ( preg_match( '#' . preg_quote( $work, '#' ) . '|wp-content|\.incoming|' . preg_quote( explode( ':', getenv( 'TOY_BOT' ) )[1], '#' ) . '#', stripslashes( $r['body'] ) ) ) {
			check( "$what: says nothing about the server", false, $r['body'] );
		}
	}
	unset( $big, $liar );
	$fat = array( 'index.html' => 'x' ) + array_fill_keys( array( 'a.txt', 'b.txt', 'c.txt', 'd.txt', 'e.txt', 'f.txt' ), str_repeat( "\0", 50 * 1024 * 1024 ) );
	foreach ( array( -( 1 << 40 ), -1, PHP_INT_MIN, 1 << 40 ) as $claim ) {
		$r = peak( 'test-toy', zip64( $fat, $claim ) );
		check( "300 MB hidden behind a size of $claim: 422, nothing unpacked", 422 === $r[1] && 0 === $r[0] && 'v1 v2 v3' === versions( 'test-toy' ), json_encode( $r ) );
	}
	unset( $fat );
	$r = upload( 'test-toy', '' );
	check( 'nothing sent: 400', 400 === $r['status'], $r['body'] );
	$r = upload( 'test-toy', str_repeat( 'x', 41 * 1024 * 1024 ) );
	check( '41 MB: 413', 413 === $r['status'], $r['status'] . ' ' . substr( $r['body'], 0, 200 ) );
	check( 'nothing got out of the toy folders', ! glob( "$toys/*.html" ) && ! glob( dirname( $toys ) . '/*.html' ) && ! file_exists( '/tmp/evil.html' ) );

	echo "At the same time\n";
	$race = function ( $toy, $zips ) {
		$m    = curl_multi_init();
		$all  = array();
		foreach ( $zips as $zip ) {
			$all[] = $c = handle( "/wp-json/jb/v1/toys/$toy", options( $zip ) );
			curl_multi_add_handle( $m, $c );
		}
		do {
			curl_multi_exec( $m, $on );
			curl_multi_select( $m, 0.1 );
		} while ( $on );
		return array_map( function ( $c ) {
			return json_decode( curl_multi_getcontent( $c ), true );
		}, $all );
	};
	$zips = array();
	for ( $i = 0; $i < 6; $i++ ) {
		$zips[] = zip( $page( "racer $i" ) );
	}
	$r   = $race( 'race-toy', $zips );
	$got = array_column( $r, 'version' );
	sort( $got );
	check( 'six different uploads get six numbers', array( 2, 3, 4, 5, 6, 7 ) === $got && 'v1 v2 v3 v4 v5 v6 v7' === versions( 'race-toy' ), json_encode( $r ) );
	$whole = true;
	foreach ( $r as $i => $one ) {
		$whole = $whole && "<!doctype html>racer $i" === @file_get_contents( "$toys/race-toy/v{$one['version']}/index.html" ) && "/* racer $i */" === @file_get_contents( "$toys/race-toy/v{$one['version']}/js/game.js" );
	}
	check( 'and each holds its own files', $whole );
	$said = array_map( function ( $i ) {
		return meta( "many-$i", 'toy_version' );
	}, range( 0, 6 ) );
	check( 'all seven posts that play it say so', 7 === count( array_filter( $said ) ), json_encode( $said ) );
	$r = $race( 'same-toy', array_fill( 0, 4, zip( $page( 'same' ) ) ) );
	check( 'four copies of one upload make one version', 'v1 v2' === versions( 'same-toy' ) && array( 2, 2, 2, 2 ) === array_column( $r, 'version' ), json_encode( $r ) );

	echo "Limits and cleaning up\n";
	$zips = array();
	for ( $i = 0; $i < 20; $i++ ) {
		$zips[] = zip( $page( "busy $i" ) );
	}
	$r = $race( 'busy-toy', $zips );
	check( '20 at once: exactly 10 versions in the day, the rest refused', 10 === count( glob( "$toys/busy-toy/v*" ) ) && 11 === count( array_filter( $r, function ( $one ) {
		return 'jb_toys_daily' === ( $one['code'] ?? '' );
	} ) ), json_encode( $r ) );
	$newest = 0;
	foreach ( $r as $i => $one ) {
		$newest = 10 === ( $one['version'] ?? 0 ) ? $i : $newest;
	}
	check( 'at the limit: 429', 429 === upload( 'busy-toy', zip( $page( 'more' ) ) )['status'] );
	check( 'at the limit, "no change" is still the answer to no change', 200 === upload( 'busy-toy', $zips[ $newest ] )['status'] );
	mkdir( "$toys/.incoming/killed", 0755 );
	mkdir( "$toys/.incoming/running", 0755 );
	touch( "$toys/.incoming/killed", time() - 3700 );
	for ( $i = 1; count( glob( "$toys/*/v*", GLOB_ONLYDIR ) ) < 60; $i++ ) {
		mkdir( "$toys/filler/v$i", 0755, true );
	}
	$r = upload( 'test-toy', zip( $page( 'sixty-first' ) ) );
	check( 'the 61st version on the site in a day: 429', 429 === $r['status'] && 'v1 v2 v3' === versions( 'test-toy' ), $r['body'] );
	foreach ( glob( "$toys/filler/v*" ) as $old ) {
		rmdir( $old );
	}
	rmdir( "$toys/filler" );
	check( 'what a killed upload left goes after an hour; one still running is left alone', ! is_dir( "$toys/.incoming/killed" ) && is_dir( "$toys/.incoming/running" ) );
	rmdir( "$toys/.incoming/running" );
	check( 'no half-made versions left', ! glob( "$toys/.incoming/*", GLOB_ONLYDIR ), implode( ' ', glob( "$toys/.incoming/*", GLOB_ONLYDIR ) ) );
	check( 'no temporary ZIPs left', ! glob( "$work/tmp/jbtoy*" ) );
	chmod( "$toys/second-toy", 0555 );
	$r = upload( 'second-toy', zip( $page( 'blocked' ) ) );
	chmod( "$toys/second-toy", 0755 );
	check( 'a folder that can\'t be written to: 500, no path shown', 500 === $r['status'] && false === strpos( stripslashes( $r['body'] ), $work ) && 'v1 v2' === versions( 'second-toy' ), $r['body'] );
}

echo "The admin screen\n";
$jar   = "$work/jar";
$boss  = array( CURLOPT_COOKIEJAR => $jar, CURLOPT_COOKIEFILE => $jar );
call( '/wp-login.php', $boss + array( CURLOPT_COOKIE => 'wordpress_test_cookie=WP%20Cookie%20check', CURLOPT_POSTFIELDS => http_build_query( array( 'log' => 'boss', 'pwd' => 'boss-pass', 'testcookie' => 1 ) ) ) );
// The site calls itself https, so its cookies are marked Secure; the test server is plain HTTP.
file_put_contents( $jar, preg_replace( '/^((?:#HttpOnly_)?\S+\t\S+\t\S+\t)TRUE/m', '$1FALSE', (string) file_get_contents( $jar ) ) );
$boss  = array( CURLOPT_COOKIEFILE => $jar );
$html  = call( '/wp-admin/edit.php?page=jb-toy-files', $boss )['body'];
$nonce = preg_match( '/name="_wpnonce" value="(\w+)"/', $html, $m ) ? $m[1] : '';
check( 'opens, with its form', '' !== $nonce && false !== strpos( $html, 'Upload as a new version' ), substr( strip_tags( $html ), 0, 200 ) );
$send = function ( $fields, $zip = null ) use ( $boss, $nonce, $work ) {
	if ( null !== $zip ) {
		file_put_contents( "$work/a.zip", $zip );
		$fields['jb_toy_zip'] = new CURLFile( "$work/a.zip", 'application/zip', 'a.zip' );
	}
	call( '/wp-admin/admin-post.php', $boss + array( CURLOPT_POSTFIELDS => $fields + array( 'action' => 'jb_toy_upload', '_wpnonce' => $nonce ) ) );
	$html = call( '/wp-admin/edit.php?page=jb-toy-files', $boss )['body'];
	return preg_match( '#<div class="notice notice-(?:error|success)"><p>(.*?)</p>#s', $html, $m ) ? html_entity_decode( $m[1], ENT_QUOTES ) : 'no notice';
};
$says = function ( $what, $want, $got ) {
	check( "$what", 1 === preg_match( $want, $got ), $got );
};
$says( 'a new toy starts at v1; a type not allowed is left out and counted', '#^Added new-toy v1: https://\S+/toys/new-toy/v1/index\.html \(1 file was left out because its type is not allowed\.\)(?: Left out: game/x\.exe\.)?$#', $send( array( 'jb_toy_slug' => 'New toy' ), zip( array( 'game/index.html' => 'one', 'game/x.exe' => 'x', '__MACOSX/game/._index.html' => 'x', 'game/.DS_Store' => 'x' ) ) ) );
check( 'with the wrapping folder gone', 'one' === @file_get_contents( "$toys/new-toy/v1/index.html" ) && ! file_exists( "$toys/new-toy/v1/x.exe" ) );
$says( 'the same files again still make v2', '#^Added new-toy v2: #', $send( array( 'jb_toy_slug' => 'new-toy' ), zip( array( 'index.html' => 'one' ) ) ) );
$says( 'a pasted page, linked to its post', '#^Added second-toy v\d+: \S+ It is now the Play link of "Second toy"\.$#', $send( array( 'jb_toy_slug' => 'second-toy', 'jb_toy_html' => '<p>it\'s "quoted"</p>', 'jb_toy_play' => 1 ) ) );
check( 'saved as typed', '<p>it\'s "quoted"</p>' === file_get_contents( "$toys/second-toy/" . basename( (string) @end( explode( ' ', versions( 'second-toy' ) ) ) ) . '/index.html' ) && '/play/second-toy/' === meta( 'second-toy', 'toy_play_url' ) );
$says( 'no post with that name', '#No post has that name, so no Play link was changed\.$#', $send( array( 'jb_toy_slug' => 'new-toy', 'jb_toy_html' => 'x', 'jb_toy_play' => 1 ) ) );
if ( 'admin' !== getenv( 'ONLY' ) ) {
	$says( 'names what it left out, escaped; messages.pl.json is fine', '#^Added new-toy v\d+: \S+ \(6 files were left out .*\) Left out: a\.exe, b&c\.exe, d\.php\.js, e\.PHP7\.json, f and more\.$#', $send( array( 'jb_toy_slug' => 'new-toy' ), zip( array( 'index.html' => 'x', 'i18n/messages.pl.json' => '{}', 'a.exe' => '', 'b&c.exe' => '', 'd.php.js' => '', 'e.PHP7.json' => '', 'f' => '', 'g' => '' ) ) ) );
	$got = call( '/play/new-toy/' )['to'];
	check( 'and messages.pl.json is there', is_file( dirname( $toys . preg_replace( '#^.*/toys#', '', $got ) ) . '/i18n/messages.pl.json' ), $got );
}
$says( 'no name', '#^Give the toy a name first#', $send( array( 'jb_toy_slug' => '', 'jb_toy_html' => 'x' ) ) );
$says( 'nothing to upload', '#^Choose a ZIP#', $send( array( 'jb_toy_slug' => 'new-toy' ) ) );
$says( 'not a ZIP', '#^That file could not be opened as a ZIP\.$#', $send( array( 'jb_toy_slug' => 'other-toy' ), 'hello' ) );
$says( 'no page', '#^No page was found to open\.#', $send( array( 'jb_toy_slug' => 'other-toy' ), zip( array( 'a.js' => 'x' ) ) ) );
$says( 'too big', '#^That ZIP is too big for a toy here \(at most 3000 files and 60 MB unpacked\)\.$#', $send( array( 'jb_toy_slug' => 'other-toy' ), zip( array( 'index.html' => 'x', 'a.txt' => str_repeat( "\0", 61 * 1024 * 1024 ) ) ) ) );
check( 'a toy that never worked leaves no folder', ! is_dir( "$toys/other-toy" ) );
$r = call( '/wp-admin/admin-post.php', $boss + array( CURLOPT_POSTFIELDS => array( 'action' => 'jb_toy_upload', '_wpnonce' => 'bad', 'jb_toy_slug' => 'new-toy', 'jb_toy_html' => 'x' ) ) );
check( 'a bad nonce: 403', 403 === $r['status'] );

$log = is_file( "$work/debug.log" ) ? array_filter( file( "$work/debug.log" ), function ( $l ) {
	return false !== strpos( $l, 'jb-toy-files' );
} ) : array();
check( 'no PHP warnings from the plugin', ! $log, implode( '      ', array_slice( $log, 0, 5 ) ) );

echo $fails ? "\n$fails failed\n" : "\nAll passed\n";
exit( $fails ? 1 : 0 );
