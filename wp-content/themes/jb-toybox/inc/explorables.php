<?php
/**
 * Explorables: small live pieces inside an article's text (assets/js/explorables.js, assets/css/explorables.css).
 *
 * They are plain HTML in the post (an HTML block), marked with data attributes, and do nothing without script:
 * the text around them already reads correctly with the default values.
 *
 * - data-explorable="stars": a slider for stars per galaxy that rewrites the totals in the sentence.
 * - data-guess="<name>": buttons for the reader's guess. A toy in the same post reports its answer with
 *   postMessage({ jb: '<name>', type: 'answer', civilizations: n }), and data-guess-result shows
 *   "You guessed … Your odds gave …" and a chart of everyone's guesses and answers.
 *
 * Everyone's answers: POST /wp-json/jb/v1/guess/<post id> with { guess, answer } as buckets. Only the bucket counts
 * are kept, on the post (jb_guesses). An address counts once per post every 12 hours, through a hash in a
 * short-lived transient, the same as "Most read" (inc/popular.php).
 *
 * The same counts in another article: [guess_results post="a-patch-of-sky" min="30"], plain HTML with no script.
 *
 * @package jb-toybox
 */

/**
 * The buckets a guess or an answer falls in, smallest first.
 *
 * @return string[]
 */
function jb_guess_buckets() {
	return array( 'none', 'few', 'thousands', 'millions', 'billions' );
}

/**
 * Loads the script and styles on a post that has an explorable, with that post's counts so far.
 */
function jb_explorables_enqueue() {
	if ( ! is_singular() ) {
		return;
	}
	$post = get_queried_object();
	if ( ! $post instanceof WP_Post ) {
		return;
	}
	$live = false !== strpos( $post->post_content, 'data-explorable' ) || false !== strpos( $post->post_content, 'data-guess' );
	if ( ! $live && ! has_shortcode( $post->post_content, 'guess_results' ) ) {
		return;
	}
	$css = 'assets/css/explorables.css';
	$js  = 'assets/js/explorables.js';
	wp_enqueue_style( 'jb-explorables', get_theme_file_uri( $css ), array( 'jb-wp' ), filemtime( get_theme_file_path( $css ) ) );
	// [guess_results] needs only the styles.
	if ( ! $live ) {
		return;
	}
	wp_enqueue_script( 'jb-explorables', get_theme_file_uri( $js ), array(), filemtime( get_theme_file_path( $js ) ), array( 'in_footer' => true, 'strategy' => 'defer' ) );
	wp_add_inline_script(
		'jb-explorables',
		'window.jbGuess = ' . wp_json_encode(
			array(
				'post'   => $post->ID,
				'url'    => rest_url( 'jb/v1/guess/' . $post->ID ),
				'counts' => jb_guess_counts( $post->ID ),
			)
		) . ';',
		'before'
	);
}
add_action( 'wp_enqueue_scripts', 'jb_explorables_enqueue', 20 );

/**
 * The counts so far for one post.
 *
 * @param int $id Post ID.
 * @return array{guess: array<string,int>, answer: array<string,int>}
 */
function jb_guess_counts( $id ) {
	$zero  = array_fill_keys( jb_guess_buckets(), 0 );
	$saved = get_post_meta( $id, 'jb_guesses', true );
	$saved = is_array( $saved ) ? $saved : array();
	$out   = array();
	foreach ( array( 'guess', 'answer' ) as $side ) {
		$out[ $side ] = $zero;
		foreach ( $zero as $b => $n ) {
			$out[ $side ][ $b ] = isset( $saved[ $side ][ $b ] ) ? (int) $saved[ $side ][ $b ] : 0;
		}
	}
	return $out;
}

/**
 * The endpoint.
 */
function jb_guess_route() {
	register_rest_route(
		'jb/v1',
		'/guess/(?P<id>\d+)',
		array(
			'methods'             => 'POST',
			'permission_callback' => '__return_true',
			'callback'            => 'jb_guess_save',
			'args'                => array( 'id' => array( 'validate_callback' => function ( $v ) { return is_numeric( $v ); } ) ),
		)
	);
}
add_action( 'rest_api_init', 'jb_guess_route' );

/**
 * Counts one reader's guess and answer, then returns the counts.
 *
 * @param WP_REST_Request $req The request.
 * @return WP_REST_Response
 */
function jb_guess_save( $req ) {
	$id   = (int) $req['id'];
	$post = get_post( $id );
	if ( ! $post || 'publish' !== $post->post_status || '' !== $post->post_password || false === strpos( $post->post_content, 'data-guess' ) ) {
		return new WP_REST_Response( null, 404 );
	}
	$buckets = jb_guess_buckets();
	$guess   = in_array( $req['guess'], $buckets, true ) ? $req['guess'] : '';
	$answer  = in_array( $req['answer'], $buckets, true ) ? $req['answer'] : '';
	$ip      = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
	$key     = 'jb_guess_' . substr( wp_hash( $ip . '|guess|' . $id ), 0, 20 );
	if ( ( $guess || $answer ) && ! get_transient( $key ) ) {
		set_transient( $key, 1, 12 * HOUR_IN_SECONDS );
		$counts = jb_guess_counts( $id );
		if ( $guess ) {
			++$counts['guess'][ $guess ];
		}
		if ( $answer ) {
			++$counts['answer'][ $answer ];
		}
		update_post_meta( $id, 'jb_guesses', $counts );
	}
	return new WP_REST_Response( jb_guess_counts( $id ), 200 );
}

/**
 * [guess_results]: what readers guessed in an article, and what their own odds gave.
 *
 * [guess_results post="a-patch-of-sky" min="30"]
 *
 * "post" is the slug of the article that asks for the guess; leave it out for the article the shortcode is in.
 * Under "min" guesses it prints one line instead of a chart, because a few guesses say little about a crowd.
 * Prints nothing for a post that isn't public or never asked for a guess, except a note to people who can edit.
 *
 * @param array|string $atts Shortcode attributes.
 * @return string
 */
function jb_guess_results_shortcode( $atts ) {
	$a    = shortcode_atts( array( 'post' => '', 'min' => 30 ), $atts, 'guess_results' );
	$slug = sanitize_title( $a['post'] );
	$post = '' === trim( $a['post'] ) ? get_post() : get_page_by_path( $slug, OBJECT, array( 'post', 'page' ) );
	$ok   = $post && 'publish' === $post->post_status && '' === $post->post_password;

	$counts  = $ok ? jb_guess_counts( $post->ID ) : array( 'guess' => array(), 'answer' => array() );
	$guesses = array_sum( $counts['guess'] );
	$answers = array_sum( $counts['answer'] );
	if ( ! $ok || ( ! $guesses && ! $answers && false === strpos( $post->post_content, 'data-guess' ) ) ) {
		return current_user_can( 'edit_posts' ) ? '<p class="guess__few">' . esc_html__( 'Only editors see this: [guess_results] found no published post with guesses at that slug.', 'jb-toybox' ) . '</p>' : '';
	}

	$min = max( 1, (int) $a['min'] );
	if ( $guesses < $min ) {
		/* translators: %s: number of guesses. */
		$so_far = $guesses ? sprintf( _n( '%s guess so far.', '%s guesses so far.', $guesses, 'jb-toybox' ), number_format_i18n( $guesses ) ) : __( 'No guesses yet.', 'jb-toybox' );
		/* translators: %s: number of guesses needed. */
		return '<p class="guess__few">' . esc_html( $so_far . ' ' . sprintf( __( 'The chart appears at %s.', 'jb-toybox' ), number_format_i18n( $min ) ) ) . '</p>';
	}

	// The two sides can have different totals (an answer counts without a guess), so bars compare shares, not counts.
	$totals = array( 'guess' => $guesses, 'answer' => $answers );
	$top    = max( max( $counts['guess'] ) / $guesses, $answers ? max( $counts['answer'] ) / $answers : 0 );
	// The same short names as SHORT in explorables.js.
	$names = array(
		'none'      => __( 'None', 'jb-toybox' ),
		'few'       => __( 'A few', 'jb-toybox' ),
		'thousands' => __( 'Thousands', 'jb-toybox' ),
		'millions'  => __( 'Millions', 'jb-toybox' ),
		'billions'  => __( 'Billions+', 'jb-toybox' ),
	);

	/* translators: %s: number of guesses. */
	$lead = sprintf( _n( '%s guess so far', '%s guesses so far', $guesses, 'jb-toybox' ), number_format_i18n( $guesses ) );
	/* translators: %s: number of answers. */
	$lead .= ', ' . sprintf( _n( 'and %s answer from a reader’s own odds.', 'and %s answers from readers’ own odds.', $answers, 'jb-toybox' ), number_format_i18n( $answers ) );

	ob_start();
	?>
<div class="guess-result">
	<p class="guess__lead"><?php echo esc_html( $lead ); ?></p>
	<table class="guess__chart guess__chart--shares">
		<caption><?php esc_html_e( 'What readers guessed, and what their odds gave, in', 'jb-toybox' ); ?> <a href="<?php echo esc_url( get_permalink( $post ) ); ?>"><?php echo esc_html( get_the_title( $post ) ); ?></a></caption>
		<thead><tr><th scope="col"><?php esc_html_e( 'Civilizations', 'jb-toybox' ); ?></th><th scope="col"><?php esc_html_e( 'Guessed', 'jb-toybox' ); ?></th><th scope="col"><?php esc_html_e( 'Odds gave', 'jb-toybox' ); ?></th></tr></thead>
		<tbody>
	<?php foreach ( $names as $bucket => $name ) : ?>
			<tr><th scope="row"><?php echo esc_html( $name ); ?></th>
		<?php
		foreach ( $totals as $side => $total ) :
			$n     = $counts[ $side ][ $bucket ];
			$share = $total ? $n / $total : 0;
			?>
			<td><span class="guess__bar guess__bar--<?php echo esc_attr( $side ); ?>" style="--w:<?php echo esc_attr( round( $share / $top, 4 ) ); ?>"></span><span class="guess__n"><?php echo esc_html( number_format_i18n( $n ) ); ?><?php if ( $total ) : ?> <span class="guess__share">(<?php echo esc_html( jb_guess_percent( $share ) ); ?>)</span><?php endif; ?></span></td>
		<?php endforeach; ?>
			</tr>
	<?php endforeach; ?>
		</tbody>
	</table>
</div>
	<?php
	return ob_get_clean();
}
add_shortcode( 'guess_results', 'jb_guess_results_shortcode' );

/**
 * A share as a whole percentage that never rounds a few readers down to none, or nearly everyone up to all.
 *
 * @param float $share 0 to 1.
 * @return string
 */
function jb_guess_percent( $share ) {
	if ( $share > 0 && $share < 0.01 ) {
		return '<1%';
	}
	if ( $share < 1 && $share > 0.99 ) {
		return '>99%';
	}
	return round( $share * 100 ) . '%';
}
