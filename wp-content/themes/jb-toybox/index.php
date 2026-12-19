<?php
/**
 * Any other list: everything, a topic, a search, a month.
 */

get_header();

if ( is_search() ) {
	/* translators: %s: what was searched for. */
	$jb_title = sprintf( __( 'Search: %s', 'jb-toybox' ), get_search_query() );
} elseif ( is_tag() || is_category() || is_tax() ) {
	$jb_title = single_term_title( '', false );
} elseif ( is_date() ) {
	$jb_title = get_the_archive_title();
} else {
	$jb_title = __( 'Everything', 'jb-toybox' );
}

$jb_found = (int) $wp_query->found_posts;
/* translators: %s: number of things. */
$jb_count = sprintf( _n( '%s thing', '%s things', $jb_found, 'jb-toybox' ), number_format_i18n( $jb_found ) );
?>
<div class="l-shell">
	<aside class="l-spine l-spine--sticky" aria-label="<?php esc_attr_e( 'Kinds of thing', 'jb-toybox' ); ?>">
		<p class="t-readout t-muted jb-spine-count"><?php echo wp_kses( $jb_count, array() ); ?></p>
		<?php jb_kind_list(); ?>
	</aside>
	<div>
		<header class="l-head">
			<h1 class="t-title"><?php echo esc_html( $jb_title ); ?></h1>
		</header>
		<?php
		jb_stack(
			$wp_query->posts,
			array(
				'label' => $jb_title,
				'seed'  => 7,
			)
		);
		?>
	</div>
</div>
<?php
get_footer();
