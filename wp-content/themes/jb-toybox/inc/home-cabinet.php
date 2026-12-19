<?php
/**
 * The home page's opening (headlines and featured blocks) and the cabinet's making-of notes.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * A toy's Play destination, when it can be opened as a web URL.
 *
 * @param WP_Post $post Post.
 * @return string
 */
function jb_cabinet_play_url( $post ) {
	if ( 'toys' !== jb_kind_slug( $post ) ) {
		return '';
	}

	$saved = get_post_meta( $post->ID, 'toy_play_url', true );
	if ( ! is_string( $saved ) ) {
		return '';
	}

	$saved = trim( $saved );
	if ( ! preg_match( '~^(?:https?://|/(?!/))~i', $saved ) || false !== strpos( $saved, '\\' ) ) {
		return '';
	}

	$url = esc_url_raw( jb_site_url( $saved ), array( 'http', 'https' ) );
	return wp_parse_url( $url, PHP_URL_HOST ) ? $url : '';
}

/**
 * The headlines that take turns under "Hi, I'm Josh Baltzell." One a visit, picked in the browser so a cached page
 * still varies; the next one is a click away. Set in Settings → General, one per line. Empty means these.
 *
 * @return string[]
 */
function jb_home_headlines() {
	$saved = trim( (string) get_option( 'jb_home_headlines', '' ) );
	$lines = '' !== $saved ? preg_split( '/\R+/', $saved ) : array(
		__( 'I like complicated problems. Some of them like me back.', 'jb-toybox' ),
		__( 'I take things apart to see how they work. Most go back together.', 'jb-toybox' ),
		__( 'People ask me how things work. I like finding out.', 'jb-toybox' ),
		__( 'I build things, lift things, and take pictures of things.', 'jb-toybox' ),
		__( 'I\'ve been building for the web since 1999, and it still surprises me.', 'jb-toybox' ),
		__( 'A personal blog about complicated problems, and the small things I build to figure them out.', 'jb-toybox' ),
	);
	return array_values( array_filter( array_map( 'trim', $lines ), 'strlen' ) );
}

/**
 * The posts the home page features, top right: every public post with "Feature on the home page" ticked in its
 * Post details, newest first. With none ticked, the newest toy stands in, so the spot is never empty.
 *
 * @return WP_Post[]
 */
function jb_home_features() {
	$args  = array(
		'post_type'      => 'post',
		'post_status'    => 'publish',
		'has_password'   => false,
		'posts_per_page' => 12,
		'no_found_rows'  => true,
	);
	$posts = get_posts( $args + array( 'meta_key' => 'home_feature', 'meta_value' => 'yes' ) ); // phpcs:ignore WordPress.DB.SlowDBQuery -- a handful of posts.
	if ( ! $posts ) {
		$posts = get_posts( array_merge( $args, array( 'posts_per_page' => 1, 'category_name' => 'toys' ) ) );
	}
	return $posts;
}

/**
 * How the featured spot picks: "random" (one at random each visit) or "newest" (the newest ticked post).
 *
 * @return string
 */
function jb_home_feature_mode() {
	return 'newest' === get_option( 'jb_home_feature_mode', 'random' ) ? 'newest' : 'random';
}

/**
 * The two home page settings on Settings → General.
 */
function jb_home_settings() {
	register_setting(
		'general',
		'jb_home_headlines',
		array(
			'type'              => 'string',
			'sanitize_callback' => 'sanitize_textarea_field',
			'default'           => '',
		)
	);
	add_settings_field(
		'jb_home_headlines',
		__( 'Home page headlines', 'jb-toybox' ),
		function () {
			printf(
				'<textarea class="large-text" rows="7" name="jb_home_headlines" id="jb_home_headlines" placeholder="%2$s">%1$s</textarea><p class="description">%3$s</p>',
				esc_textarea( get_option( 'jb_home_headlines', '' ) ),
				esc_attr( implode( "\n", jb_home_headlines() ) ),
				esc_html__( 'One per line. Each visit shows one at random under "Hi, I\'m Josh Baltzell." Leave empty for the built-in set shown in grey.', 'jb-toybox' )
			);
		},
		'general'
	);
	register_setting(
		'general',
		'jb_home_feature_mode',
		array(
			'type'              => 'string',
			'sanitize_callback' => function ( $v ) {
				return 'newest' === $v ? 'newest' : 'random';
			},
			'default'           => 'random',
		)
	);
	add_settings_field(
		'jb_home_feature_mode',
		__( 'Home page feature', 'jb-toybox' ),
		function () {
			$mode = jb_home_feature_mode();
			echo '<select name="jb_home_feature_mode" id="jb_home_feature_mode">';
			printf( '<option value="random"%s>%s</option>', selected( $mode, 'random', false ), esc_html__( 'One at random each visit', 'jb-toybox' ) );
			printf( '<option value="newest"%s>%s</option>', selected( $mode, 'newest', false ), esc_html__( 'Always the newest', 'jb-toybox' ) );
			echo '</select><p class="description">' . esc_html__( 'Picks from the posts with "Feature on the home page" ticked in their Post details. With none ticked, the newest toy is shown.', 'jb-toybox' ) . '</p>';
		},
		'general'
	);
}
add_action( 'admin_init', 'jb_home_settings' );

/**
 * Short making-of notes from the NOTES.md files in Browser-Games' drop-machine,
 * picnic-raid, and honest-minigolf game directories.
 *
 * @param WP_Post $post Post.
 * @return string Plain text.
 */
function jb_cabinet_story( $post ) {
	switch ( $post->post_name ) {
		case 'beat-drop':
			return __( 'Beat Drop works out a ball’s path before it falls and reuses that path on each drop. When a note shifts toward the beat grid, the animation adjusts too. The ball you see still hits the bar exactly when you hear it.', 'jb-toybox' );
		case 'picnic-raid':
			return __( 'Putting a beetle in front sounded like a good plan until the faster ants could pass it. Now bugs on the same trail leave a little space and wait in line. If the bug in front gets stuck, the whole line waits.', 'jb-toybox' );
		case 'honest-minigolf':
			return __( 'Hal’s speech bubble needed the top-left corner of the screen, right where the Back link usually goes. I moved Back to the top right, so you can still leave the game without anything sitting on Hal’s words.', 'jb-toybox' );
	}
	return '';
}
