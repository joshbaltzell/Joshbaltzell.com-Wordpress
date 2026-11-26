<?php
/**
 * The homepage cabinet.
 */

get_header();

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
$jb_toys    = jb_kind_by_slug( 'toys' );
$jb_feature = jb_cabinet_feature();
$jb_play    = $jb_feature ? jb_cabinet_play_url( $jb_feature ) : '';
$jb_pages   = jb_nav_pages();
$jb_social  = jb_social_links();
?>
<div class="cabinet" data-cabinet>
	<section class="cabinet__marquee" aria-labelledby="cabinet-title">
		<div class="cabinet__intro">
			<h1 class="t-shout" id="cabinet-title"><?php esc_html_e( 'I like complicated problems.', 'jb-toybox' ); ?></h1>
			<p class="cabinet__lead"><?php esc_html_e( 'Sometimes I build a little game to figure one out.', 'jb-toybox' ); ?></p>
		</div>
		<div class="cabinet__feature">
			<?php if ( $jb_feature ) : ?>
			<div class="cabinet__demo" aria-hidden="true">
				<span class="cabinet__ball"></span>
				<span class="cabinet__bar"></span>
			</div>
			<div class="cabinet__feature-copy">
				<h2 class="t-heading"><?php esc_html_e( 'Beat Drop', 'jb-toybox' ); ?></h2>
				<p><?php esc_html_e( 'Drop a ball. Every bar it hits plays a note.', 'jb-toybox' ); ?></p>
				<?php if ( $jb_play ) : ?>
				<a class="btn cabinet__action" href="<?php echo esc_url( $jb_play ); ?>" target="_blank" rel="noopener"><span aria-hidden="true">▶</span> <?php esc_html_e( 'Play Beat Drop', 'jb-toybox' ); ?><span class="sr-only"> <?php esc_html_e( '(opens in a new tab)', 'jb-toybox' ); ?></span></a>
				<?php else : ?>
				<a class="btn cabinet__action" href="<?php echo esc_url( get_permalink( $jb_feature ) ); ?>"><?php esc_html_e( 'Read about Beat Drop', 'jb-toybox' ); ?></a>
				<?php endif; ?>
			</div>
			<?php else : ?>
			<div class="cabinet__feature-copy">
				<h2 class="t-heading"><?php esc_html_e( 'Toys and games', 'jb-toybox' ); ?></h2>
				<p><?php esc_html_e( 'Small games and experiments you can explore in the browser.', 'jb-toybox' ); ?></p>
				<a class="btn cabinet__action" href="<?php echo esc_url( $jb_toys['url'] ); ?>"><?php esc_html_e( 'Browse toys', 'jb-toybox' ); ?></a>
			</div>
			<?php endif; ?>
		</div>
	</section>

	<?php jb_cabinet_draw( jb_cabinet_catalog() ); ?>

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

	<details class="cabinet__base">
		<summary><span><?php esc_html_e( 'False bottom', 'jb-toybox' ); ?></span><span class="cabinet__seam" aria-hidden="true"></span></summary>
		<article class="cabinet__paper">
			<p class="t-tag"><?php esc_html_e( 'On paper', 'jb-toybox' ); ?></p>
			<h2 class="t-subhead"><?php esc_html_e( 'Beat Drop’s chaos switch', 'jb-toybox' ); ?></h2>
			<p><?php esc_html_e( 'The early plan for Beat Drop had a chaos switch. Turn it on and the balls would collide, changing the pattern a little as it played. In the first release, balls pass through one another, so each drop follows the same path and the loop stays in time.', 'jb-toybox' ); ?></p>
		</article>
	</details>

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
