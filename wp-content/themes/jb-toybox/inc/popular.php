<?php
/**
 * "Most read": a count of visits to each post, kept on the post (jb_views), and the top few on the home page.
 *
 * Pages are cached, so PHP can't count a visit itself. A post page sends one small request instead (site.js): once
 * per browser per post, never for a logged-in user. The server counts an address once per post every 12 hours,
 * keeping only a hash of it in a short-lived transient. No outside service, no cookies.
 *
 * @package jb-toybox
 */

/**
 * The endpoint: POST /wp-json/jb/v1/seen/<id>.
 */
function jb_popular_route() {
	register_rest_route(
		'jb/v1',
		'/seen/(?P<id>\d+)',
		array(
			'methods'             => 'POST',
			'permission_callback' => '__return_true',
			'callback'            => 'jb_popular_seen',
			'args'                => array( 'id' => array( 'validate_callback' => function ( $v ) { return is_numeric( $v ); } ) ),
		)
	);
}
add_action( 'rest_api_init', 'jb_popular_route' );

/**
 * Counts one visit.
 *
 * @param WP_REST_Request $req The request.
 * @return WP_REST_Response
 */
function jb_popular_seen( $req ) {
	$id   = (int) $req['id'];
	$post = get_post( $id );
	if ( ! $post || 'post' !== $post->post_type || 'publish' !== $post->post_status || '' !== $post->post_password ) {
		return new WP_REST_Response( null, 204 );
	}
	$ip  = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
	$key = 'jb_seen_' . substr( wp_hash( $ip . '|' . $id ), 0, 20 );
	if ( get_transient( $key ) ) {
		return new WP_REST_Response( null, 204 );
	}
	set_transient( $key, 1, 12 * HOUR_IN_SECONDS );
	update_post_meta( $id, 'jb_views', (int) get_post_meta( $id, 'jb_views', true ) + 1 );
	return new WP_REST_Response( null, 204 );
}

/**
 * The most-read posts, once there is enough to go on: at least three posts with five visits or more.
 *
 * @param int $count How many.
 * @return WP_Post[] Empty until then.
 */
function jb_popular_posts( $count = 5 ) {
	$posts = get_posts(
		array(
			'post_type'      => 'post',
			'post_status'    => 'publish',
			'has_password'   => false,
			'posts_per_page' => $count,
			'no_found_rows'  => true,
			'meta_key'       => 'jb_views', // phpcs:ignore WordPress.DB.SlowDBQuery -- a few dozen posts.
			'orderby'        => 'meta_value_num',
			'order'          => 'DESC',
			'meta_query'     => array( array( 'key' => 'jb_views', 'value' => 5, 'compare' => '>=', 'type' => 'NUMERIC' ) ), // phpcs:ignore WordPress.DB.SlowDBQuery
		)
	);
	return count( $posts ) >= 3 ? $posts : array();
}

/**
 * The home page's "Most read" list: numbered, title and kind, nothing when there isn't enough to go on.
 */
function jb_popular_list() {
	$posts = jb_popular_posts();
	if ( ! $posts ) {
		return;
	}
	?>
<section class="popular" aria-labelledby="popular-title">
	<h2 class="t-tag" id="popular-title"><?php esc_html_e( 'Most read', 'jb-toybox' ); ?></h2>
	<ol class="popular__list">
		<?php foreach ( $posts as $post ) : ?>
		<li><a class="link" href="<?php echo esc_url( get_permalink( $post ) ); ?>"><?php echo esc_html( get_the_title( $post ) ); ?></a> <span class="popular__kind t-readout"><?php echo esc_html( jb_kind( $post )['singular'] ); ?></span></li>
		<?php endforeach; ?>
	</ol>
</section>
	<?php
}
