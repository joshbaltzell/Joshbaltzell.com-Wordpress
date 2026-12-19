<?php
/**
 * Homepage cabinet claw and prize tray.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Render the draw only when there's at least one public prize in the catalog.
 *
 * @param array $entries Public entries supplied by jb_cabinet_catalog().
 */
function jb_cabinet_draw( $entries ) {
	if ( ! $entries ) {
		return;
	}

	$catalog = wp_json_encode( $entries, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );
	if ( false === $catalog ) {
		return;
	}

	$tray_id = wp_unique_id( 'cabinet-tray-' );
	$title_id = wp_unique_id( 'cabinet-prize-' );
	?>
	<section class="cabinet-draw" data-cabinet-draw hidden
		aria-labelledby="<?php echo esc_attr( $tray_id ); ?>"
		data-again="<?php esc_attr_e( 'Pick another', 'jb-toybox' ); ?>"
		data-drawing="<?php esc_attr_e( 'Drawing a prize…', 'jb-toybox' ); ?>"
		data-play="<?php esc_attr_e( 'Play', 'jb-toybox' ); ?>"
		data-read="<?php esc_attr_e( 'Read', 'jb-toybox' ); ?>">
		<div class="cabinet-draw__stage" data-draw-stage aria-hidden="true">
			<div class="cabinet-draw__rail"></div>
			<div class="cabinet-draw__dock"></div>
			<div class="cabinet-draw__cases">
				<i></i><i></i><i></i><i></i>
			</div>
			<div class="cabinet-draw__slot"></div>
			<div class="cabinet-draw__parcel"></div>
			<div class="cabinet-draw__carriage">
				<div class="cabinet-draw__rig">
					<div class="cabinet-draw__cable"></div>
					<div class="cabinet-draw__claw">
						<i class="cabinet-draw__finger"></i><i class="cabinet-draw__finger"></i>
					</div>
				</div>
			</div>
		</div>
		<div class="cabinet-draw__tray">
			<h2 class="cabinet-draw__label" id="<?php echo esc_attr( $tray_id ); ?>"><?php esc_html_e( 'Prize tray', 'jb-toybox' ); ?></h2>
			<button class="btn btn--primary cabinet-draw__button" type="button" data-draw-button><?php esc_html_e( 'Surprise me', 'jb-toybox' ); ?></button>
			<div class="cabinet-draw__prize" data-draw-prize hidden>
				<p class="cabinet-draw__name" id="<?php echo esc_attr( $title_id ); ?>">
					<span class="cabinet-draw__ant" data-draw-ant hidden aria-hidden="true"><i></i></span><span data-draw-title></span>
				</p>
				<a class="cabinet-draw__link" data-draw-link aria-describedby="<?php echo esc_attr( $title_id ); ?>">
					<span data-draw-link-label></span><span class="sr-only" data-draw-new-tab hidden> <?php esc_html_e( '(opens in a new tab)', 'jb-toybox' ); ?></span>
				</a>
			</div>
		</div>
		<p class="sr-only" data-draw-status role="status" aria-atomic="true"></p>
		<script type="application/json" data-draw-catalog><?php echo $catalog; // phpcs:ignore WordPress.Security.EscapeOutput -- JSON hex flags escape script-breaking characters. ?></script>
	</section>
	<?php
}
