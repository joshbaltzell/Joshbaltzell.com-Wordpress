<?php
/**
 * How a link to this site looks when it is shared: a description for search results, Open Graph and X card tags
 * for the preview card on X, LinkedIn, Bluesky, Mastodon, Slack, iMessage and the rest, and structured data for
 * search engines. A post's card is its title, its Excerpt and its featured image. The home page and lists use the
 * site's own card (assets/img/share.jpg, 1200×630). Posts also get a Share line in their spine.
 *
 * @package jb-toybox
 */

/**
 * The text of a description: tags stripped, spaces collapsed, cut at a word near $max characters.
 *
 * @param string $text Raw text or HTML.
 * @param int    $max  Longest it may be.
 * @return string
 */
function jb_share_text( $text, $max = 200 ) {
	$text = trim( preg_replace( '/\s+/u', ' ', wp_strip_all_tags( strip_shortcodes( (string) $text ) ) ) );
	if ( mb_strlen( $text ) <= $max ) {
		return $text;
	}
	$cut = mb_substr( $text, 0, $max - 1 );
	$cut = preg_replace( '/\s+\S*$/u', '', $cut );
	return rtrim( $cut, " ,.;:–—-" ) . '…';
}

/**
 * The X username from the X address in Settings → General, with its @, or ''.
 *
 * @return string
 */
function jb_share_x_handle() {
	$url = (string) get_option( 'jb_link_x', '' );
	return preg_match( '#^https?://(?:www\.)?(?:x|twitter)\.com/@?([A-Za-z0-9_]{1,15})/?$#', $url, $m ) ? '@' . $m[1] : '';
}

/**
 * Everything the card for the current page needs.
 *
 * @return array{title: string, description: string, url: string, type: string, image: array, published: string, modified: string}
 */
function jb_share_data() {
	$site = get_bloginfo( 'name' );
	$data = array(
		'title'       => $site,
		'description' => jb_share_text( get_bloginfo( 'description' ) ),
		'url'         => home_url( '/' ),
		'type'        => 'website',
		'image'       => array(
			'url'    => get_theme_file_uri( 'assets/img/share.jpg' ),
			'width'  => 1200,
			'height' => 630,
			'alt'    => $site . ': ' . get_bloginfo( 'description' ),
		),
		'published'   => '',
		'modified'    => '',
	);

	if ( is_front_page() ) {
		$front = (int) get_option( 'page_on_front' );
		if ( $front && has_excerpt( $front ) ) {
			$data['description'] = jb_share_text( get_the_excerpt( $front ) );
		}
		return $data;
	}

	if ( is_singular() ) {
		$post                = get_queried_object();
		$data['title']       = wp_strip_all_tags( get_the_title( $post ) );
		$data['url']         = wp_get_canonical_url( $post ) ? wp_get_canonical_url( $post ) : get_permalink( $post );
		$data['description'] = jb_share_text( has_excerpt( $post ) ? get_the_excerpt( $post ) : $post->post_content );
		if ( 'post' === $post->post_type ) {
			$data['type']      = 'article';
			$data['published'] = get_post_time( 'c', true, $post );
			$data['modified']  = get_post_modified_time( 'c', true, $post );
		}
		$thumb = get_post_thumbnail_id( $post );
		if ( $thumb ) {
			$img = wp_get_attachment_image_src( $thumb, 'large' );
			if ( $img ) {
				$alt           = trim( (string) get_post_meta( $thumb, '_wp_attachment_image_alt', true ) );
				$data['image'] = array(
					'url'    => $img[0],
					'width'  => (int) $img[1],
					'height' => (int) $img[2],
					'alt'    => '' !== $alt ? $alt : $data['title'],
				);
			}
		}
		return $data;
	}

	if ( is_category() || is_tag() || is_tax() ) {
		$term          = get_queried_object();
		$data['title'] = single_term_title( '', false ) . ' · ' . $site;
		$data['url']   = get_term_link( $term );
		if ( term_description( $term ) ) {
			$data['description'] = jb_share_text( term_description( $term ) );
		}
		return $data;
	}

	if ( is_search() || is_404() ) {
		$data['url'] = '';
	}
	return $data;
}

/**
 * Make an address absolute and https when the page is, for the card.
 *
 * @param string $url Address.
 * @return string
 */
function jb_share_url( $url ) {
	return esc_url( function_exists( 'jb_site_url' ) ? jb_site_url( $url ) : $url );
}

/**
 * The tags, in <head>.
 */
function jb_share_tags() {
	$d      = jb_share_data();
	$handle = jb_share_x_handle();
	$tags   = array();

	if ( '' !== $d['description'] ) {
		$tags[] = array( 'name', 'description', $d['description'] );
	}
	$tags[] = array( 'property', 'og:site_name', get_bloginfo( 'name' ) );
	$tags[] = array( 'property', 'og:locale', str_replace( '-', '_', get_bloginfo( 'language' ) ) );
	$tags[] = array( 'property', 'og:type', $d['type'] );
	$tags[] = array( 'property', 'og:title', $d['title'] );
	if ( '' !== $d['description'] ) {
		$tags[] = array( 'property', 'og:description', $d['description'] );
	}
	if ( '' !== $d['url'] ) {
		$tags[] = array( 'property', 'og:url', jb_share_url( $d['url'] ) );
	}
	$tags[] = array( 'property', 'og:image', jb_share_url( $d['image']['url'] ) );
	$tags[] = array( 'property', 'og:image:width', (string) $d['image']['width'] );
	$tags[] = array( 'property', 'og:image:height', (string) $d['image']['height'] );
	$tags[] = array( 'property', 'og:image:alt', $d['image']['alt'] );
	if ( $d['published'] ) {
		$tags[] = array( 'property', 'article:published_time', $d['published'] );
		$tags[] = array( 'property', 'article:modified_time', $d['modified'] );
	}
	$tags[] = array( 'name', 'twitter:card', 'summary_large_image' );
	if ( $handle ) {
		$tags[] = array( 'name', 'twitter:site', $handle );
		$tags[] = array( 'name', 'twitter:creator', $handle );
	}

	echo "\n<!-- Share cards: jb-toybox inc/share.php -->\n";
	foreach ( $tags as $tag ) {
		printf( '<meta %s="%s" content="%s">' . "\n", $tag[0], esc_attr( $tag[1] ), esc_attr( $tag[2] ) );
	}
	jb_share_schema( $d );
}
add_action( 'wp_head', 'jb_share_tags', 2 );

/**
 * Structured data: who the site belongs to, and, on a post, what it is.
 *
 * @param array $d From jb_share_data().
 */
function jb_share_schema( $d ) {
	$same_as = array();
	foreach ( function_exists( 'jb_social_links' ) ? jb_social_links() : array() as $link ) {
		$same_as[] = $link['url'];
	}
	$person = array(
		'@type' => 'Person',
		'name'  => 'Josh Baltzell',
		'url'   => home_url( '/' ),
	);
	if ( $same_as ) {
		$person['sameAs'] = $same_as;
	}

	if ( is_front_page() ) {
		$graph = array(
			'@type'       => 'WebSite',
			'name'        => get_bloginfo( 'name' ),
			'description' => get_bloginfo( 'description' ),
			'url'         => home_url( '/' ),
			'author'      => $person,
		);
	} elseif ( is_singular( 'post' ) ) {
		$graph = array(
			'@type'            => 'BlogPosting',
			'headline'         => $d['title'],
			'description'      => $d['description'],
			'url'              => jb_share_url( $d['url'] ),
			'mainEntityOfPage' => jb_share_url( $d['url'] ),
			'image'            => jb_share_url( $d['image']['url'] ),
			'datePublished'    => $d['published'],
			'dateModified'     => $d['modified'],
			'author'           => $person,
		);
	} else {
		return;
	}
	$graph = array( '@context' => 'https://schema.org' ) + $graph;
	echo '<script type="application/ld+json">' . wp_json_encode( $graph, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) . "</script>\n";
}

/**
 * The Share line in a post's spine: the system share sheet where there is one (phones), otherwise it copies the
 * address. Without script it is a plain link to the post.
 *
 * @return array{value: string}
 */
function jb_share_fact() {
	$url = get_permalink();
	return array(
		'value' => '<a class="link" href="' . esc_url( $url ) . '" data-share data-share-title="' . esc_attr( wp_strip_all_tags( get_the_title() ) ) . '" data-share-done="' . esc_attr__( 'Link copied', 'jb-toybox' ) . '">' . esc_html__( 'Copy link', 'jb-toybox' ) . '</a>',
	);
}

/**
 * The feed carries each post's featured image, so feed readers and RSS-to-email show it.
 *
 * @param string $content Feed content or excerpt.
 * @return string
 */
function jb_share_feed_image( $content ) {
	if ( has_post_thumbnail() ) {
		$content = '<p>' . get_the_post_thumbnail( null, 'large' ) . '</p>' . $content;
	}
	return $content;
}
add_filter( 'the_excerpt_rss', 'jb_share_feed_image' );
add_filter( 'the_content_feed', 'jb_share_feed_image' );
