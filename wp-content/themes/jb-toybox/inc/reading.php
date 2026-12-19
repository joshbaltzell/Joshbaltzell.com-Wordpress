<?php
/**
 * Small things that make a post nicer to read and share: a link on every heading, a short bio at the end of each
 * post, and "Updated" on a toy whose newest version came later than its post.
 *
 * @package jb-toybox
 */

/**
 * Gives each h2 and h3 in a post an id (kept if the editor already set one) and a "#" link to it, so a section can
 * be linked to. Only on a single post or page, in the main content.
 *
 * @param string $html The post's content.
 * @return string
 */
function jb_heading_links( $html ) {
	if ( ! is_singular() || ! in_the_loop() || ! is_main_query() ) {
		return $html;
	}
	$used = array();
	return preg_replace_callback(
		'#<h([23])([^>]*)>(.*?)</h\1>#s',
		function ( $m ) use ( &$used ) {
			list( , $level, $attrs, $inner ) = $m;
			if ( preg_match( '/\sid="([^"]+)"/', $attrs, $id ) ) {
				$slug = $id[1];
			} else {
				$base = sanitize_title( wp_strip_all_tags( $inner ) );
				$base = '' !== $base ? $base : 'section';
				$slug = $base;
				for ( $n = 2; isset( $used[ $slug ] ); $n++ ) {
					$slug = "$base-$n";
				}
				$attrs .= ' id="' . esc_attr( $slug ) . '"';
			}
			$used[ $slug ] = true;
			/* translators: %s: the heading's text. */
			$label = sprintf( __( 'Link to “%s”', 'jb-toybox' ), wp_strip_all_tags( $inner ) );
			return "<h$level$attrs>$inner<a class=\"heading-link\" href=\"#" . esc_attr( $slug ) . '" aria-label="' . esc_attr( $label ) . "\">#</a></h$level>";
		},
		$html
	);
}
add_filter( 'the_content', 'jb_heading_links', 20 );

/**
 * The bio at the end of a post: one or two sentences (Settings → General) and a link to the About page.
 */
function jb_post_bio() {
	$text = trim( (string) get_option( 'jb_bio', '' ) );
	if ( '' === $text ) {
		$text = jb_bio_default();
	}
	$about = null;
	foreach ( jb_nav_pages() as $page ) {
		if ( 'about' === $page->post_name ) {
			$about = $page;
		}
	}
	?>
<aside class="post-bio" aria-label="<?php esc_attr_e( 'About the author', 'jb-toybox' ); ?>">
	<p><?php echo esc_html( $text ); ?><?php if ( $about ) : ?> <a class="link" href="<?php echo esc_url( get_permalink( $about ) ); ?>"><?php esc_html_e( 'More about me', 'jb-toybox' ); ?></a><?php endif; ?></p>
</aside>
	<?php
}

/**
 * The bio when none is set.
 *
 * @return string
 */
function jb_bio_default() {
	return __( 'I\'m Josh Baltzell. I like complicated problems, and when I want to understand one I build a small version of it.', 'jb-toybox' );
}

/**
 * The bio field on Settings → General.
 */
function jb_bio_setting() {
	register_setting(
		'general',
		'jb_bio',
		array(
			'type'              => 'string',
			'sanitize_callback' => 'sanitize_text_field',
			'default'           => '',
		)
	);
	add_settings_field(
		'jb_bio',
		__( 'Bio at the end of posts', 'jb-toybox' ),
		function () {
			printf(
				'<input type="text" class="large-text" name="jb_bio" id="jb_bio" value="%1$s" placeholder="%2$s"><p class="description">%3$s</p>',
				esc_attr( get_option( 'jb_bio', '' ) ),
				esc_attr( jb_bio_default() ),
				esc_html__( 'One or two sentences. A link to the About page follows it. Leave empty for the text shown in grey.', 'jb-toybox' )
			);
		},
		'general'
	);
}
add_action( 'admin_init', 'jb_bio_setting' );

/**
 * When a toy's newest version went up, if that was after its post: Toy files sets toy_updated when a new version
 * is uploaded with Play ticked.
 *
 * @param int|null $id Post ID, or the current one.
 * @return string Escaped date for the spine, or ''.
 */
function jb_toy_updated( $id = null ) {
	$id   = $id ? $id : get_the_ID();
	$date = (string) get_post_meta( $id, 'toy_updated', true );
	$time = $date ? strtotime( $date ) : false;
	if ( ! $time || $time <= get_post_time( 'U', false, $id ) ) {
		return '';
	}
	return '<time datetime="' . esc_attr( gmdate( 'Y-m-d', $time ) ) . '">' . esc_html( wp_date( 'j M Y', $time ) ) . '</time>';
}
