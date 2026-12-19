<?php
/**
 * The end of every page: a joke, the same links plus RSS, and the small print.
 */

// One of these, picked in the browser so a cached page still changes.
$jb_footer_lines = array(
	__( 'This is a footer.', 'jb-toybox' ),
	__( 'You reached the bottom. Nothing else down here. I checked.', 'jb-toybox' ),
	__( 'Thanks for scrolling all the way down here.', 'jb-toybox' ),
	__( 'Footer. Holds the rest of the page up.', 'jb-toybox' ),
	__( 'End of the page. The toys are back up top.', 'jb-toybox' ),
);
$jb_privacy = get_privacy_policy_url();

?>
</main>
</div>
<!-- The bottom of the page. Things that fall off it end up here. -->
<footer class="site-footer">
	<div class="l-page site-footer__in">
		<p class="site-footer__line" data-footer-lines="<?php echo esc_attr( wp_json_encode( $jb_footer_lines ) ); ?>"><?php echo esc_html( $jb_footer_lines[0] ); ?></p>
		<script>(function(p){try{var l=JSON.parse(p.dataset.footerLines);p.textContent=l[Math.floor(Math.random()*l.length)];}catch(e){}})(document.currentScript.previousElementSibling);</script>
		<div>
			<ul class="site-footer__list">
				<?php
				foreach ( array_keys( jb_kinds() ) as $jb_slug ) :
					$jb_kind = jb_kind_by_slug( $jb_slug );
					// Only kinds that have something in them yet.
					if ( empty( $jb_kind['term'] ) || ! (int) $jb_kind['term']->count ) {
						continue;
					}
					?>
				<li><a class="link" href="<?php echo esc_url( $jb_kind['url'] ); ?>"><?php echo esc_html( $jb_kind['plural'] ); ?></a></li>
				<?php endforeach; ?>
				<?php foreach ( jb_nav_pages() as $jb_page ) : ?>
				<li><a class="link" href="<?php echo esc_url( get_permalink( $jb_page ) ); ?>"><?php echo esc_html( get_the_title( $jb_page ) ); ?></a></li>
				<?php endforeach; ?>
				<?php foreach ( jb_social_links() as $jb_link ) : ?>
				<li><?php echo jb_social_link( $jb_link ); // phpcs:ignore WordPress.Security.EscapeOutput -- escaped in jb_social_link(). ?></li>
				<?php endforeach; ?>
				<li><a class="link" href="<?php echo esc_url( get_feed_link() ); ?>"><?php esc_html_e( 'RSS', 'jb-toybox' ); ?></a></li>
				<li hidden data-site-sound-item><button class="link site-footer__sound" type="button" data-site-sound aria-pressed="true"><?php esc_html_e( 'Sound on', 'jb-toybox' ); ?></button></li>
			</ul>
			<p class="site-footer__meta t-readout">
				&copy; <?php echo esc_html( wp_date( 'Y' ) ); ?> <?php bloginfo( 'name' ); ?>.
				<?php esc_html_e( 'A personal blog. The opinions are mine, not my employer\'s.', 'jb-toybox' ); ?>
				<?php if ( $jb_privacy ) : ?>
				<a class="link" href="<?php echo esc_url( $jb_privacy ); ?>"><?php esc_html_e( 'Privacy', 'jb-toybox' ); ?></a>
				<?php endif; ?>
			</p>
		</div>
	</div>
</footer>
<?php wp_footer(); ?>
</body>
</html>
