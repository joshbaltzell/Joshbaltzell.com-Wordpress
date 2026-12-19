<?php
/**
 * Explorables: small live pieces inside an article's text (assets/js/explorables.js, assets/css/explorables.css).
 *
 * They are plain HTML in the post (an HTML block), marked with data attributes, and do nothing without script:
 * the text around them already reads correctly with the default values.
 *
 * - data-explorable="stars": a slider for stars per galaxy that rewrites the totals in the sentence.
 * - data-guess="<name>": buttons for the reader's guess. A toy in the same post reports its answer with
 *   postMessage({ jb: '<name>', type: 'answer', civilizations: n }), and data-guess-result shows
 *   "You guessed … Your odds gave …" and a chart of everyone's guesses and answers.
 *
 * Everyone's answers: POST /wp-json/jb/v1/guess/<post id> with { guess, answer } as buckets. Only the bucket counts
 * are kept, on the post (jb_guesses). An address counts once per post every 12 hours, through a hash in a
 * short-lived transient, the same as "Most read" (inc/popular.php).
 *
 * @package jb-toybox
 */

/**
 * The buckets a guess or an answer falls in, smallest first.
 *
 * @return string[]
 */
function jb_guess_buckets() {
	return array( 'none', 'few', 'thousands', 'millions', 'billions' );
}

/**
 * Loads the script and styles on a post that has an explorable, with that post's counts so far.
 */
function jb_explorables_enqueue() {
	if ( ! is_singular() ) {
		return;
	}
	$post = get_queried_object();
	if ( ! $post instanceof WP_Post || ( false === strpos( $post->post_content, 'data-explorable' ) && false === strpos( $post->post_content, 'data-guess' ) ) ) {
		return;
	}
	$css = 'assets/css/explorables.css';
	$js  = 'assets/js/explorables.js';
	wp_enqueue_style( 'jb-explorables', get_theme_file_uri( $css ), array( 'jb-wp' ), filemtime( get_theme_file_path( $css ) ) );
	wp_enqueue_script( 'jb-explorables', get_theme_file_uri( $js ), array(), filemtime( get_theme_file_path( $js ) ), array( 'in_footer' => true, 'strategy' => 'defer' ) );
	wp_add_inline_script(
		'jb-explorables',
		'window.jbGuess = ' . wp_json_encode(
			array(
				'post'   => $post->ID,
				'url'    => rest_url( 'jb/v1/guess/' . $post->ID ),
				'counts' => jb_guess_counts( $post->ID ),
			)
		) . ';',
		'before'
	);
}
add_action( 'wp_enqueue_scripts', 'jb_explorables_enqueue', 20 );

/**
 * The counts so far for one post.
 *
 * @param int $id Post ID.
 * @return array{guess: array<string,int>, answer: array<string,int>}
 */
function jb_guess_counts( $id ) {
	$zero  = array_fill_keys( jb_guess_buckets(), 0 );
	$saved = get_post_meta( $id, 'jb_guesses', true );
	$saved = is_array( $saved ) ? $saved : array();
	$out   = array();
	foreach ( array( 'guess', 'answer' ) as $side ) {
		$out[ $side ] = $zero;
		foreach ( $zero as $b => $n ) {
			$out[ $side ][ $b ] = isset( $saved[ $side ][ $b ] ) ? (int) $saved[ $side ][ $b ] : 0;
		}
	}
	return $out;
}

/**
 * The endpoint.
 */
function jb_guess_route() {
	register_rest_route(
		'jb/v1',
		'/guess/(?P<id>\d+)',
		array(
			'methods'             => 'POST',
			'permission_callback' => '__return_true',
			'callback'            => 'jb_guess_save',
			'args'                => array( 'id' => array( 'validate_callback' => function ( $v ) { return is_numeric( $v ); } ) ),
		)
	);
}
add_action( 'rest_api_init', 'jb_guess_route' );

/**
 * Counts one reader's guess and answer, then returns the counts.
 *
 * @param WP_REST_Request $req The request.
 * @return WP_REST_Response
 */
function jb_guess_save( $req ) {
	$id   = (int) $req['id'];
	$post = get_post( $id );
	if ( ! $post || 'publish' !== $post->post_status || '' !== $post->post_password || false === strpos( $post->post_content, 'data-guess' ) ) {
		return new WP_REST_Response( null, 404 );
	}
	$buckets = jb_guess_buckets();
	$guess   = in_array( $req['guess'], $buckets, true ) ? $req['guess'] : '';
	$answer  = in_array( $req['answer'], $buckets, true ) ? $req['answer'] : '';
	$ip      = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
	$key     = 'jb_guess_' . substr( wp_hash( $ip . '|guess|' . $id ), 0, 20 );
	if ( ( $guess || $answer ) && ! get_transient( $key ) ) {
		set_transient( $key, 1, 12 * HOUR_IN_SECONDS );
		$counts = jb_guess_counts( $id );
		if ( $guess ) {
			++$counts['guess'][ $guess ];
		}
		if ( $answer ) {
			++$counts['answer'][ $answer ];
		}
		update_post_meta( $id, 'jb_guesses', $counts );
	}
	return new WP_REST_Response( jb_guess_counts( $id ), 200 );
}
