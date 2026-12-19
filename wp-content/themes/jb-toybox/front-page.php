<?php
/**
 * The home page: an opening (a headline that changes each visit and a featured block), then the pile.
 */

get_header();
?>
<!--
  You found the back of the cabinet.

   .-----------------.
   | o             o |   <- the screws are real
   |  .-----------.  |
   |  |  []  []   |  |
   |  |   [] []   |  |
   |  '-----------'  |
   '-----------------'

  Try turning one. Anticlockwise.
-->
<?php

$jb_newest = get_posts(
	array(
		'post_type'           => 'post',
		'post_status'         => 'publish',
		'has_password'        => false,
		'posts_per_page'      => 36,
		'ignore_sticky_posts' => true,
		'no_found_rows'       => true,
	)
);
$jb_all     = get_post_type_archive_link( 'post' );
$jb_lines    = jb_home_headlines();
$jb_front    = (int) get_option( 'page_on_front' );
$jb_lead     = $jb_front && has_excerpt( $jb_front ) ? get_the_excerpt( $jb_front ) : '';
$jb_features = jb_home_features();
$jb_mode     = jb_home_feature_mode();
$jb_pages   = jb_nav_pages();
$jb_social  = jb_social_links();
?>
<div class="cabinet" data-cabinet>
	<?php // Two screws hold the cabinet up (assets/js/cabinet-screws.js). Undo one and it tips; undo both and it drops. ?>
	<button class="cabinet__screw cabinet__screw--l" type="button" data-screw="l" hidden aria-label="<?php esc_attr_e( 'Top-left screw. Press to turn it.', 'jb-toybox' ); ?>"></button>
	<button class="cabinet__screw cabinet__screw--r" type="button" data-screw="r" hidden aria-label="<?php esc_attr_e( 'Top-right screw. Press to turn it.', 'jb-toybox' ); ?>"></button>
	<section class="cabinet__marquee" aria-labelledby="cabinet-title">
		<div class="cabinet__intro">
			<h1 id="cabinet-title">
				<span class="cabinet__hi"><?php esc_html_e( 'Hi, I\'m Josh Baltzell.', 'jb-toybox' ); ?></span>
				<span class="t-shout cabinet__headline" data-headlines="<?php echo esc_attr( wp_json_encode( $jb_lines ) ); ?>"><?php echo esc_html( $jb_lines[0] ); ?></span>
			</h1>
			<?php if ( count( $jb_lines ) > 1 ) : ?>
			<script>(function(){var h=document.currentScript.previousElementSibling.querySelector('[data-headlines]'),l=JSON.parse(h.dataset.headlines),i=Math.floor(Math.random()*l.length);h.textContent=l[i];h.dataset.at=i;})();</script>
			<button class="cabinet__again" type="button" data-headline-next hidden><span aria-hidden="true">&#8635;</span> <?php esc_html_e( 'Say it another way', 'jb-toybox' ); ?></button>
			<?php endif; ?>
			<?php if ( $jb_lead ) : ?>
			<p class="cabinet__lead"><?php echo wp_kses_post( $jb_lead ); ?></p>
			<?php endif; ?>
		</div>
		<?php if ( $jb_features ) : ?>
		<div class="cabinet__feature" data-home-feature="<?php echo esc_attr( $jb_mode ); ?>">
			<p class="t-tag cabinet__feature-label"><?php esc_html_e( 'Featured', 'jb-toybox' ); ?></p>
			<ul class="cabinet__features" role="list">
				<?php foreach ( $jb_features as $jb_i => $jb_post ) : ?>
				<li<?php echo $jb_i ? ' hidden' : ''; ?>><?php jb_card( $jb_post, false, null, true ); ?></li>
				<?php endforeach; ?>
			</ul>
			<?php if ( count( $jb_features ) > 1 ) : ?>
			<button class="cabinet__again" type="button" data-feature-next hidden><span aria-hidden="true">&#8635;</span> <?php esc_html_e( 'Show me another', 'jb-toybox' ); ?></button>
			<?php endif; ?>
		</div>
		<?php endif; ?>
	</section>

	<section class="cabinet__collection" aria-labelledby="latest">
		<div class="cabinet__collection-header">
			<h2 class="t-heading" id="latest"><?php esc_html_e( 'The newest things', 'jb-toybox' ); ?></h2>
			<nav class="cabinet__catalog" aria-label="<?php esc_attr_e( 'Browse by category', 'jb-toybox' ); ?>">
				<?php jb_kind_list(); ?>
			</nav>
		</div>
		<?php
		jb_stack(
			$jb_newest,
			array(
				'label'       => __( 'The newest things', 'jb-toybox' ),
				'seed'        => 5,
				'batch'       => 9,
				'batch_phone' => 9,
				'cabinet'     => true,
			)
		);
		?>
		<?php if ( $jb_all && untrailingslashit( $jb_all ) !== untrailingslashit( home_url() ) ) : ?>
		<p class="cabinet__all"><a class="link link--more" href="<?php echo esc_url( $jb_all ); ?>"><?php esc_html_e( 'Everything, back to the first one', 'jb-toybox' ); ?></a></p>
		<?php endif; ?>
	</section>

	<dialog class="cabinet__story cabinet__paper" id="cabinet-story" aria-labelledby="cabinet-story-title" aria-describedby="cabinet-story-note">
		<form method="dialog">
			<p class="t-tag"><?php esc_html_e( 'Making of', 'jb-toybox' ); ?></p>
			<button class="btn" type="submit" autofocus><?php esc_html_e( 'Close', 'jb-toybox' ); ?></button>
		</form>
		<h2 class="t-heading" id="cabinet-story-title"></h2>
		<p id="cabinet-story-note"></p>
		<a class="btn cabinet__action" target="_blank" rel="noopener" data-cabinet-story-play hidden><?php esc_html_e( 'Play', 'jb-toybox' ); ?><span class="sr-only"> <?php esc_html_e( '(opens in a new tab)', 'jb-toybox' ); ?></span></a>
	</dialog>
</div>

<?php if ( $jb_pages || $jb_social ) : ?>
<nav class="cabinet-links" aria-label="<?php esc_attr_e( 'About Josh Baltzell', 'jb-toybox' ); ?>">
	<?php foreach ( $jb_pages as $jb_page ) : ?>
	<a class="link link--more" href="<?php echo esc_url( get_permalink( $jb_page ) ); ?>"><?php echo esc_html( get_the_title( $jb_page ) ); ?></a>
	<?php endforeach; ?>
	<?php if ( $jb_social ) : ?>
	<span><?php esc_html_e( 'Also on', 'jb-toybox' ); ?> <?php echo implode( ' &middot; ', array_map( 'jb_social_link', $jb_social ) ); // phpcs:ignore WordPress.Security.EscapeOutput -- escaped in jb_social_link(). ?></span>
	<?php endif; ?>
</nav>
<?php endif; ?>

<?php
get_footer();
