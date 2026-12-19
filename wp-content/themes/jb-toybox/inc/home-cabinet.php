<?php
/**
 * Featured toy and editorial details for the homepage cabinet.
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
 * All public posts for the surprise draw, including older items outside the well.
 *
 * @return array[] Post ID, title, destination, action and slug.
 */
function jb_cabinet_catalog() {
	$posts = get_posts(
		array(
			'post_type'              => 'post',
			'post_status'            => 'publish',
			'has_password'           => false,
			'posts_per_page'         => -1,
			'update_post_term_cache' => true,
			'update_post_meta_cache' => true,
		)
	);

	$entries = array();
	foreach ( $posts as $post ) {
		$play  = jb_cabinet_play_url( $post );
		$title = trim( html_entity_decode( wp_strip_all_tags( get_the_title( $post ) ), ENT_QUOTES | ENT_HTML5, 'UTF-8' ) );
		$entries[] = array(
			'id'     => (int) $post->ID,
			'title'  => '' !== $title ? $title : __( 'Untitled', 'jb-toybox' ),
			'url'    => $play ? $play : get_permalink( $post ),
			'action' => $play ? 'Play' : 'Read',
			'slug'   => $post->post_name,
		);
	}
	return $entries;
}

/**
 * The featured game, if the matching post is public.
 *
 * @return WP_Post|null
 */
function jb_cabinet_feature() {
	$post = get_page_by_path( 'beat-drop', OBJECT, 'post' );
	return $post && 'post' === $post->post_type && 'publish' === $post->post_status && '' === $post->post_password ? $post : null;
}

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
