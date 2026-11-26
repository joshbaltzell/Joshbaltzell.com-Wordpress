<?php
/**
 * Google Analytics. The Measurement ID (G-…) is set in Settings → General. The tag loads only on the live site
 * (jb_is_live_site() from mu-plugins/jb-search-visibility.php), so Local and staging never send visits, and never
 * for a logged-in user, so editing the site doesn't count as traffic.
 *
 * @package jb-toybox
 */

/**
 * The saved Measurement ID, or '' when there is none or it isn't one.
 *
 * @return string
 */
function jb_analytics_id() {
	$id = strtoupper( trim( (string) get_option( 'jb_ga_id', '' ) ) );
	return preg_match( '/^G-[A-Z0-9]{4,20}$/', $id ) ? $id : '';
}

/**
 * The field on Settings → General.
 */
function jb_analytics_setting() {
	register_setting(
		'general',
		'jb_ga_id',
		array(
			'type'              => 'string',
			'default'           => '',
			'sanitize_callback' => function ( $value ) {
				$value = strtoupper( trim( (string) $value ) );
				return preg_match( '/^G-[A-Z0-9]{4,20}$/', $value ) ? $value : '';
			},
		)
	);
	add_settings_field(
		'jb_ga_id',
		__( 'Google Analytics ID', 'jb-toybox' ),
		function () {
			printf(
				'<input type="text" class="regular-text code" name="jb_ga_id" id="jb_ga_id" value="%s" placeholder="G-XXXXXXXXXX"><p class="description">%s</p>',
				esc_attr( get_option( 'jb_ga_id', '' ) ),
				esc_html__( 'The Measurement ID from Google Analytics (Admin → Data streams). It is only used on the live site, and never for logged-in users.', 'jb-toybox' )
			);
		},
		'general'
	);
}
add_action( 'admin_init', 'jb_analytics_setting' );

/**
 * The tag, early in <head>.
 */
function jb_analytics_tag() {
	$id = jb_analytics_id();
	if ( '' === $id || is_user_logged_in() || ! function_exists( 'jb_is_live_site' ) || ! jb_is_live_site() ) {
		return;
	}
	?>
<script async src="https://www.googletagmanager.com/gtag/js?id=<?php echo esc_attr( $id ); ?>"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',<?php echo wp_json_encode( $id ); ?>);</script>
	<?php
}
add_action( 'wp_head', 'jb_analytics_tag', 1 );
