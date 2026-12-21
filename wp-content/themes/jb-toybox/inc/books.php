<?php
/**
 * Books I'd suggest: Pages → Book list, and the Books page (page-books.php).
 *
 * The list comes from the Audible library spreadsheet: upload the .xlsx (or a .csv saved from it) and every row
 * with something in its "Suggested" column becomes a book. Columns are found by their heading: Title, Author,
 * Link, Suggested, and optionally Shelf, Summary, Note, Series, Book (its number in the series), Pages and Year. Row order is kept as "recently added", so keep the
 * spreadsheet newest first. Uploading again updates the list and keeps each book's shelf and note, which can be
 * set on the same screen. Everything is stored in one option, jb_books.
 *
 * Each book opens to show its details, an optional note, and links to Audible and to Amazon. With an Amazon
 * Associates tag saved on that screen the Amazon link carries the tag, and the page shows a disclosure line.
 *
 * @package jb-toybox
 */

/**
 * The shelves, in the order the page shows them, with the part colour each one's spines use.
 *
 * @return array<string, array{label: string, part: string}>
 */
function jb_book_shelves() {
	return array(
		'sci-fi'   => array( 'label' => __( 'Sci-fi', 'jb-toybox' ), 'part' => 'night', 'code' => 'SF' ),
		'fiction'  => array( 'label' => __( 'Fiction', 'jb-toybox' ), 'part' => 'ember', 'code' => 'FIC' ),
		'memoir'   => array( 'label' => __( 'Memoir and humor', 'jb-toybox' ), 'part' => 'straw', 'code' => 'MEM' ),
		'lives'    => array( 'label' => __( 'Lives and history', 'jb-toybox' ), 'part' => 'slate', 'code' => 'BIO' ),
		'ideas'    => array( 'label' => __( 'Science and ideas', 'jb-toybox' ), 'part' => 'olive', 'code' => 'SCI' ),
		'business' => array( 'label' => __( 'Work and money', 'jb-toybox' ), 'part' => 'moss', 'code' => 'BUS' ),
	);
}

/**
 * The saved list.
 *
 * @return array{books: array<int, array>, updated: string, tag: string}
 */
function jb_books_data() {
	$data = get_option( 'jb_books', array() );
	return wp_parse_args(
		is_array( $data ) ? $data : array(),
		array(
			'books'   => array(),
			'updated' => '',
			'tag'     => '',
		)
	);
}

/**
 * Read a spreadsheet into rows of cells. Handles the first sheet of an .xlsx, or a .csv.
 *
 * @param string $path File on disk.
 * @param string $name Original file name, for its extension.
 * @return array<int, array<int, string>>|WP_Error
 */
function jb_books_read_sheet( $path, $name ) {
	$ext = strtolower( pathinfo( $name, PATHINFO_EXTENSION ) );
	if ( 'csv' === $ext ) {
		$rows = array();
		$fh   = fopen( $path, 'r' ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		if ( ! $fh ) {
			return new WP_Error( 'read', __( 'Could not read the file.', 'jb-toybox' ) );
		}
		while ( false !== ( $row = fgetcsv( $fh, 0, ',', '"', '\\' ) ) ) { // phpcs:ignore WordPress.CodeAnalysis.AssignmentInCondition
			$rows[] = array_map( 'strval', $row );
		}
		fclose( $fh ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		if ( $rows && isset( $rows[0][0] ) ) {
			$rows[0][0] = preg_replace( '/^\xEF\xBB\xBF/', '', $rows[0][0] ); // a byte-order mark from Excel
		}
		return $rows;
	}
	if ( 'xlsx' !== $ext ) {
		return new WP_Error( 'type', __( 'Upload an .xlsx or .csv file.', 'jb-toybox' ) );
	}
	if ( ! class_exists( 'ZipArchive' ) ) {
		return new WP_Error( 'zip', __( 'This server cannot open .xlsx files. Save the sheet as .csv and upload that.', 'jb-toybox' ) );
	}
	$zip = new ZipArchive();
	if ( true !== $zip->open( $path ) ) {
		return new WP_Error( 'zip', __( 'That .xlsx file could not be opened.', 'jb-toybox' ) );
	}
	$strings = array();
	$shared  = $zip->getFromName( 'xl/sharedStrings.xml' );
	if ( $shared ) {
		$xml = simplexml_load_string( $shared, 'SimpleXMLElement', LIBXML_NONET );
		if ( $xml ) {
			foreach ( $xml->si as $si ) {
				// Plain text is in <t>; text with mixed formatting is split across <r><t>.
				$text = isset( $si->t ) ? (string) $si->t : '';
				foreach ( $si->r as $run ) {
					$text .= (string) $run->t;
				}
				$strings[] = $text;
			}
		}
	}
	$sheet = $zip->getFromName( 'xl/worksheets/sheet1.xml' );
	$zip->close();
	if ( ! $sheet ) {
		return new WP_Error( 'sheet', __( 'No first sheet found in that file.', 'jb-toybox' ) );
	}
	$xml = simplexml_load_string( $sheet, 'SimpleXMLElement', LIBXML_NONET );
	if ( ! $xml || ! isset( $xml->sheetData ) ) {
		return new WP_Error( 'sheet', __( 'The first sheet could not be read.', 'jb-toybox' ) );
	}
	$rows = array();
	foreach ( $xml->sheetData->row as $row ) {
		$cells = array();
		foreach ( $row->c as $c ) {
			$ref = (string) $c['r'];
			$col = 0;
			foreach ( str_split( preg_replace( '/\d+/', '', $ref ) ) as $letter ) {
				$col = $col * 26 + ( ord( $letter ) - 64 );
			}
			$type = (string) $c['t'];
			if ( 's' === $type ) {
				$value = $strings[ (int) $c->v ] ?? '';
			} elseif ( 'inlineStr' === $type ) {
				$value = (string) $c->is->t;
			} else {
				$value = (string) $c->v;
			}
			$cells[ max( 0, $col - 1 ) ] = $value;
		}
		if ( $cells ) {
			$filled = array_fill( 0, max( array_keys( $cells ) ) + 1, '' );
			$rows[] = array_replace( $filled, $cells );
		}
	}
	return $rows;
}

/**
 * Turn sheet rows into books, keeping shelves and notes already set for the same title and author.
 *
 * @param array<int, array<int, string>> $rows  Rows, headings first.
 * @param array<int, array>              $prior Books saved before.
 * @return array<int, array>|WP_Error
 */
function jb_books_from_rows( $rows, $prior = array() ) {
	if ( count( $rows ) < 2 ) {
		return new WP_Error( 'empty', __( 'The sheet has no rows under its headings.', 'jb-toybox' ) );
	}
	$head = array();
	foreach ( $rows[0] as $i => $h ) {
		$head[ strtolower( trim( $h ) ) ] = $i;
	}
	foreach ( array( 'title', 'author', 'suggested' ) as $need ) {
		if ( ! isset( $head[ $need ] ) ) {
			/* translators: %s: a column heading. */
			return new WP_Error( 'head', sprintf( __( 'No "%s" column. The first row needs headings: Title, Author, Link, Score, Suggested.', 'jb-toybox' ), ucfirst( $need ) ) );
		}
	}
	$col = function ( $row, $key ) use ( $head ) {
		$alias = array( 'shelf' => 'genre', 'book' => '#' );
		$k     = $head[ $key ] ?? ( isset( $alias[ $key ] ) ? ( $head[ $alias[ $key ] ] ?? null ) : null );
		return null === $k ? '' : trim( (string) ( $row[ $k ] ?? '' ) );
	};
	$keep = array();
	foreach ( $prior as $b ) {
		$keep[ jb_book_key( $b['title'], $b['author'] ) ] = $b;
	}
	$shelves = jb_book_shelves();
	$books   = array();
	foreach ( array_slice( $rows, 1 ) as $i => $row ) {
		if ( '' === $col( $row, 'suggested' ) || '' === $col( $row, 'title' ) ) {
			continue;
		}
		$title  = $col( $row, 'title' );
		$author = $col( $row, 'author' );
		$old    = $keep[ jb_book_key( $title, $author ) ] ?? array();
		$link   = $col( $row, 'link' );
		$link   = preg_match( '#^https://(www\.)?audible\.com/#', $link ) ? $link : '';
		$pages  = (int) $col( $row, 'pages' );
		$year   = (int) $col( $row, 'year' );
		$num    = (float) ( '' !== $col( $row, 'book' ) ? $col( $row, 'book' ) : $col( $row, 'series #' ) );
		$shelf  = sanitize_key( $col( $row, 'shelf' ) );
		if ( ! isset( $shelves[ $shelf ] ) ) {
			$shelf = jb_book_shelf_from_label( $col( $row, 'shelf' ) );
		}
		$books[] = array(
			'title'  => $title,
			'author' => $author,
			'link'   => $link,
			'asin'   => preg_match( '#/([A-Z0-9]{10})(?:[/?]|$)#', $link, $m ) ? $m[1] : '',
			'order'  => $i,
			'shelf'  => $shelf ? $shelf : ( $old['shelf'] ?? '' ),
			'note'   => '' !== $col( $row, 'note' ) ? $col( $row, 'note' ) : ( $old['note'] ?? '' ),
			'summary' => '' !== $col( $row, 'summary' ) ? $col( $row, 'summary' ) : ( $old['summary'] ?? '' ),
			'series' => '' !== $col( $row, 'series' ) ? $col( $row, 'series' ) : ( $old['series'] ?? '' ),
			'num'    => $num ? $num : ( $old['num'] ?? 0 ),
			'pages'  => $pages ? $pages : ( $old['pages'] ?? 0 ),
			'year'   => $year ? $year : ( $old['year'] ?? 0 ),
			'cover'  => (int) $col( $row, 'cover' ) ? (int) $col( $row, 'cover' ) : ( $old['cover'] ?? 0 ),
			'spine'  => jb_book_spine( $col( $row, 'spine' ) ) ? jb_book_spine( $col( $row, 'spine' ) ) : ( $old['spine'] ?? '' ),
		);
	}
	if ( ! $books ) {
		return new WP_Error( 'none', __( 'No rows are marked in the Suggested column.', 'jb-toybox' ) );
	}
	return $books;
}

/**
 * A book's identity across uploads.
 *
 * @param string $title  Title.
 * @param string $author Author.
 * @return string
 */
function jb_book_key( $title, $author ) {
	return strtolower( preg_replace( '/\W+/u', '', $title . '|' . $author ) );
}

/**
 * A shelf typed in a spreadsheet as its label ("Sci-fi") rather than its key.
 *
 * @param string $label What was typed.
 * @return string Shelf key, or ''.
 */
function jb_book_shelf_from_label( $label ) {
	$want = strtolower( preg_replace( '/[^a-z]/i', '', $label ) );
	foreach ( jb_book_shelves() as $key => $shelf ) {
		if ( '' !== $want && ( strtolower( preg_replace( '/[^a-z]/i', '', $shelf['label'] ) ) === $want || $key === $want ) ) {
			return $key;
		}
	}
	return '';
}

/**
 * Where a book's link goes: Amazon with the Associates tag when one is saved and the book has an ASIN, else
 * Audible, else an Audible search for it.
 *
 * @param array  $book Book.
 * @param string $tag  Associates tag, or ''.
 * @return string
 */
function jb_book_url( $book, $tag ) {
	if ( $book['link'] ) {
		return $book['link'];
	}
	return 'https://www.audible.com/search?keywords=' . rawurlencode( $book['title'] . ' ' . $book['author'] );
}

/**
 * The book on Amazon: the audiobook by its ASIN when there is a tag (so the tag applies to it), otherwise a
 * search for the title and author, with the tag if there is one.
 *
 * @param array  $book Book.
 * @param string $tag  Associates tag, or ''.
 * @return string
 */
function jb_book_amazon_url( $book, $tag ) {
	if ( $tag && $book['asin'] ) {
		return 'https://www.amazon.com/dp/' . rawurlencode( $book['asin'] ) . '?tag=' . rawurlencode( $tag );
	}
	$url = 'https://www.amazon.com/s?k=' . rawurlencode( $book['title'] . ' ' . $book['author'] );
	return $tag ? $url . '&tag=' . rawurlencode( $tag ) : $url;
}

/**
 * A book's cover picture on Open Library, by its cover number. It is loaded from Open Library, as they ask, for the
 * books on screen and the one being opened (books.js). default=false makes a missing cover fail rather than show a blank.
 *
 * @param int $id Open Library cover number.
 * @return string
 */
function jb_book_cover_url( $id ) {
	return 'https://covers.openlibrary.org/b/id/' . (int) $id . '-L.jpg?default=false';
}

/**
 * Every book with the fields added since the list began, so older saved lists still work.
 *
 * @param array $book Book.
 * @return array
 */
function jb_book_defaults( $book ) {
	return wp_parse_args( $book, array( 'title' => '', 'author' => '', 'link' => '', 'asin' => '', 'order' => 0, 'shelf' => '', 'note' => '', 'summary' => '', 'series' => '', 'num' => 0, 'pages' => 0, 'year' => 0, 'cover' => 0, 'spine' => '' ) );
}

/* ───────── Pages → Book list ───────── */

add_action(
	'admin_menu',
	function () {
		add_pages_page( __( 'Book list', 'jb-toybox' ), __( 'Book list', 'jb-toybox' ), 'manage_options', 'jb-books', 'jb_books_admin' );
	}
);

/**
 * Handle the two forms, then redirect back with a message.
 */
function jb_books_admin_post() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'Not allowed.', 'jb-toybox' ) );
	}
	check_admin_referer( 'jb-books' );
	$data = jb_books_data();
	$msg  = '';
	if ( isset( $_POST['jb_books_upload'] ) ) {
		$file = $_FILES['jb_books_file'] ?? null; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		if ( ! $file || UPLOAD_ERR_OK !== (int) $file['error'] || ! is_uploaded_file( $file['tmp_name'] ) ) {
			$msg = 'error:' . __( 'Choose a file to upload.', 'jb-toybox' );
		} else {
			$rows  = jb_books_read_sheet( $file['tmp_name'], sanitize_file_name( $file['name'] ) );
			$books = is_wp_error( $rows ) ? $rows : jb_books_from_rows( $rows, $data['books'] );
			if ( is_wp_error( $books ) ) {
				$msg = 'error:' . $books->get_error_message();
			} else {
				$data['books']   = $books;
				$data['updated'] = wp_date( 'Y-m-d' );
				/* translators: %d: number of books. */
				$msg = 'ok:' . sprintf( _n( '%d book in the list.', '%d books in the list.', count( $books ), 'jb-toybox' ), count( $books ) );
			}
		}
	} else {
		$shelves = jb_book_shelves();
		$posted  = wp_unslash( $_POST['jb_book'] ?? array() ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		foreach ( $data['books'] as $i => $book ) {
			if ( ! isset( $posted[ $i ] ) || ! is_array( $posted[ $i ] ) ) {
				continue;
			}
			$shelf                         = sanitize_key( $posted[ $i ]['shelf'] ?? '' );
			$data['books'][ $i ]['shelf'] = isset( $shelves[ $shelf ] ) ? $shelf : '';
			$data['books'][ $i ]['note']   = sanitize_textarea_field( $posted[ $i ]['note'] ?? '' );
			$data['books'][ $i ]['summary'] = sanitize_textarea_field( $posted[ $i ]['summary'] ?? '' );
			$data['books'][ $i ]['series'] = sanitize_text_field( $posted[ $i ]['series'] ?? '' );
			$data['books'][ $i ]['num']    = max( 0, (float) ( $posted[ $i ]['num'] ?? 0 ) );
			$data['books'][ $i ]['pages']  = max( 0, (int) ( $posted[ $i ]['pages'] ?? 0 ) );
			$data['books'][ $i ]['year']   = max( 0, (int) ( $posted[ $i ]['year'] ?? 0 ) );
			$data['books'][ $i ]['cover']  = max( 0, (int) ( $posted[ $i ]['cover'] ?? 0 ) );
			$data['books'][ $i ]['spine']  = jb_book_spine( wp_unslash( $posted[ $i ]['spine'] ?? '' ) ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		}
		$data['tag'] = preg_replace( '/[^A-Za-z0-9_-]/', '', wp_unslash( $_POST['jb_books_tag'] ?? '' ) ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		$msg         = 'ok:' . __( 'Saved.', 'jb-toybox' );
	}
	update_option( 'jb_books', $data, false );
	wp_safe_redirect( add_query_arg( 'jb_msg', rawurlencode( $msg ), admin_url( 'edit.php?post_type=page&page=jb-books' ) ) );
	exit;
}
add_action( 'admin_post_jb_books', 'jb_books_admin_post' );

/**
 * The Book list screen.
 */
function jb_books_admin() {
	$data    = jb_books_data();
	$shelves = jb_book_shelves();
	$msg     = isset( $_GET['jb_msg'] ) ? sanitize_text_field( wp_unslash( $_GET['jb_msg'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	$page    = get_page_by_path( 'books' );
	?>
	<div class="wrap">
		<h1><?php esc_html_e( 'Book list', 'jb-toybox' ); ?></h1>
		<?php if ( $msg ) : ?>
			<div class="notice notice-<?php echo 0 === strpos( $msg, 'error:' ) ? 'error' : 'success'; ?>"><p><?php echo esc_html( preg_replace( '/^(ok|error):/', '', $msg ) ); ?></p></div>
		<?php endif; ?>
		<p>
			<?php esc_html_e( 'Upload the Audible library spreadsheet (.xlsx or .csv). Rows with anything in the Suggested column become the list, in the sheet\'s order. Shelves and notes set below are kept when you upload again.', 'jb-toybox' ); ?>
			<?php if ( $page ) : ?>
				<a href="<?php echo esc_url( get_permalink( $page ) ); ?>"><?php esc_html_e( 'View the Books page', 'jb-toybox' ); ?></a>
			<?php else : ?>
				<?php esc_html_e( 'Publish a page with the slug "books" to show it.', 'jb-toybox' ); ?>
			<?php endif; ?>
		</p>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" enctype="multipart/form-data">
			<input type="hidden" name="action" value="jb_books">
			<?php wp_nonce_field( 'jb-books' ); ?>
			<input type="file" name="jb_books_file" accept=".xlsx,.csv">
			<?php submit_button( __( 'Upload', 'jb-toybox' ), 'secondary', 'jb_books_upload', false ); ?>
			<?php if ( $data['updated'] ) : ?>
				<?php /* translators: %s: a date. */ ?>
				<span class="description"><?php echo esc_html( sprintf( __( 'Last uploaded %s.', 'jb-toybox' ), $data['updated'] ) ); ?></span>
			<?php endif; ?>
		</form>

		<?php if ( $data['books'] ) : ?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="jb_books">
			<?php wp_nonce_field( 'jb-books' ); ?>
			<h2><?php esc_html_e( 'Affiliate links', 'jb-toybox' ); ?></h2>
			<p>
				<label for="jb-books-tag"><?php esc_html_e( 'Amazon Associates tag', 'jb-toybox' ); ?></label>
				<input id="jb-books-tag" name="jb_books_tag" value="<?php echo esc_attr( $data['tag'] ); ?>" placeholder="yourtag-20" class="regular-text">
				<br><span class="description"><?php esc_html_e( 'Leave empty for plain links. With a tag, each book\'s Amazon link carries it, and the page says the Amazon links are affiliate links. Audible links never carry it.', 'jb-toybox' ); ?></span>
			</p>
			<h2>
				<?php
				/* translators: %d: number of books. */
				echo esc_html( sprintf( __( 'Books (%d)', 'jb-toybox' ), count( $data['books'] ) ) );
				?>
			</h2>
			<p class="description"><?php esc_html_e( 'Series and book number group books together on the page. Pages set how thick a spine is. Pages and years came from Open Library; fix any that look wrong. The note shows inside the open book; leave a blank line between paragraphs.', 'jb-toybox' ); ?></p>
			<table class="widefat striped">
				<thead><tr><th><?php esc_html_e( 'Book', 'jb-toybox' ); ?></th><th><?php esc_html_e( 'Shelf', 'jb-toybox' ); ?></th><th><?php esc_html_e( 'Series', 'jb-toybox' ); ?></th><th><?php esc_html_e( 'Book #', 'jb-toybox' ); ?></th><th><?php esc_html_e( 'Pages', 'jb-toybox' ); ?></th><th><?php esc_html_e( 'Year', 'jb-toybox' ); ?></th><th><?php esc_html_e( 'Cover #', 'jb-toybox' ); ?></th><th><?php esc_html_e( 'Spine and lettering', 'jb-toybox' ); ?></th><th style="width:22%"><?php esc_html_e( 'What it\'s about', 'jb-toybox' ); ?></th><th style="width:22%"><?php esc_html_e( 'Your note (optional)', 'jb-toybox' ); ?></th></tr></thead>
				<tbody>
				<?php
				foreach ( $data['books'] as $i => $book ) :
					$book = jb_book_defaults( $book );
					$n    = 'jb_book[' . (int) $i . ']';
					?>
					<tr>
						<td><strong><?php echo esc_html( $book['title'] ); ?></strong><br><?php echo esc_html( $book['author'] ); ?><?php echo $book['link'] ? '' : ' <em>' . esc_html__( '(no link: searches Audible)', 'jb-toybox' ) . '</em>'; ?></td>
						<td><select name="<?php echo esc_attr( $n ); ?>[shelf]">
							<option value=""><?php esc_html_e( '(none)', 'jb-toybox' ); ?></option>
							<?php foreach ( $shelves as $key => $shelf ) : ?>
							<option value="<?php echo esc_attr( $key ); ?>"<?php selected( $book['shelf'], $key ); ?>><?php echo esc_html( $shelf['label'] ); ?></option>
							<?php endforeach; ?>
						</select></td>
						<td><input name="<?php echo esc_attr( $n ); ?>[series]" value="<?php echo esc_attr( $book['series'] ); ?>" size="14"></td>
						<td><input name="<?php echo esc_attr( $n ); ?>[num]" value="<?php echo $book['num'] ? esc_attr( $book['num'] ) : ''; ?>" size="3" inputmode="decimal"></td>
						<td><input name="<?php echo esc_attr( $n ); ?>[pages]" value="<?php echo $book['pages'] ? (int) $book['pages'] : ''; ?>" size="4" inputmode="numeric"></td>
						<td><input name="<?php echo esc_attr( $n ); ?>[year]" value="<?php echo $book['year'] ? (int) $book['year'] : ''; ?>" size="4" inputmode="numeric"></td>
						<td><input name="<?php echo esc_attr( $n ); ?>[cover]" value="<?php echo $book['cover'] ? (int) $book['cover'] : ''; ?>" size="8" inputmode="numeric"><?php if ( $book['cover'] ) : ?><br><a href="<?php echo esc_url( jb_book_cover_url( $book['cover'] ) ); ?>" target="_blank" rel="noopener"><?php esc_html_e( 'see it', 'jb-toybox' ); ?></a><?php endif; ?></td>
						<td><input name="<?php echo esc_attr( $n ); ?>[spine]" value="<?php echo esc_attr( $book['spine'] ); ?>" size="15" placeholder="#7a1f12 #f4a640"><?php if ( $book['spine'] ) : ?><br><span style="display:inline-block;padding:0 .4em;background:<?php echo esc_attr( strtok( $book['spine'], ' ' ) ); ?>;color:<?php echo esc_attr( substr( $book['spine'], 8 ) ); ?>">Aa</span><?php endif; ?></td>
						<td><textarea name="<?php echo esc_attr( $n ); ?>[summary]" rows="3" class="large-text"><?php echo esc_textarea( $book['summary'] ); ?></textarea></td>
						<td><textarea name="<?php echo esc_attr( $n ); ?>[note]" rows="<?php echo $book['note'] ? 4 : 1; ?>" class="large-text"><?php echo esc_textarea( $book['note'] ); ?></textarea></td>
					</tr>
				<?php endforeach; ?>
				</tbody>
			</table>
			<?php submit_button( __( 'Save', 'jb-toybox' ) ); ?>
		</form>
		<?php endif; ?>
	</div>
	<?php
}

/* ───────── The Books page ───────── */

add_action(
	'wp_enqueue_scripts',
	function () {
		if ( ! is_page( 'books' ) ) {
			return;
		}
		foreach ( array( 'css' => 'assets/css/books.css', 'js' => 'assets/js/books.js' ) as $kind => $file ) {
			if ( 'css' === $kind ) {
				wp_enqueue_style( 'jb-books', get_theme_file_uri( $file ), array( 'jb-wp' ), filemtime( get_theme_file_path( $file ) ) );
			} else {
				wp_enqueue_script( 'jb-books', get_theme_file_uri( $file ), array(), filemtime( get_theme_file_path( $file ) ), array( 'in_footer' => true, 'strategy' => 'defer' ) );
			}
		}
	},
	20
);

/**
 * The shelf: controls, then every book. Without script it is a plain list, and each book links to Audible.
 * With script a book opens (books.js) to show its details, the note, and links to Audible and Amazon.
 */
function jb_books_shelf() {
	$data = jb_books_data();
	if ( ! $data['books'] ) {
		return;
	}
	$shelves = jb_book_shelves();
	$books   = array_map( 'jb_book_defaults', $data['books'] );
	$counts  = array_count_values( array_filter( wp_list_pluck( $books, 'shelf' ) ) );
	$tag     = $data['tag'];
	?>
<section class="books" data-books aria-label="<?php esc_attr_e( 'Books', 'jb-toybox' ); ?>">
	<div class="books__bar" data-books-bar hidden>
		<div class="books__chips topics" role="group" aria-label="<?php esc_attr_e( 'Shelf', 'jb-toybox' ); ?>">
			<button class="topic is-on" type="button" data-books-shelf="" aria-pressed="true"><?php esc_html_e( 'All', 'jb-toybox' ); ?> <span class="books__n"><?php echo (int) count( $books ); ?></span></button>
			<?php foreach ( $shelves as $key => $shelf ) : ?>
				<?php
				if ( empty( $counts[ $key ] ) ) {
					continue;
				}
				?>
			<button class="topic" type="button" data-books-shelf="<?php echo esc_attr( $key ); ?>" data-part="<?php echo esc_attr( $shelf['part'] ); ?>" aria-pressed="false"><?php echo esc_html( $shelf['label'] ); ?> <span class="books__n"><?php echo (int) $counts[ $key ]; ?></span></button>
			<?php endforeach; ?>
		</div>
		<div class="books__tools">
			<label class="books__sort"><span><?php esc_html_e( 'Sort', 'jb-toybox' ); ?></span>
				<select data-books-sort>
					<option value="author"><?php esc_html_e( 'Author', 'jb-toybox' ); ?></option>
					<option value="title"><?php esc_html_e( 'Title', 'jb-toybox' ); ?></option>
					<option value="order"><?php esc_html_e( 'Recently added', 'jb-toybox' ); ?></option>
					<option value="year"><?php esc_html_e( 'Year published', 'jb-toybox' ); ?></option>
					<option value="pages"><?php esc_html_e( 'Shortest first', 'jb-toybox' ); ?></option>
				</select>
			</label>
			<span class="books__view" role="group" aria-label="<?php esc_attr_e( 'View', 'jb-toybox' ); ?>"><button class="btn btn--small" type="button" data-books-view="shelf" aria-pressed="true"><?php esc_html_e( 'Shelf', 'jb-toybox' ); ?></button><button class="btn btn--small" type="button" data-books-view="list" aria-pressed="false"><?php esc_html_e( 'List', 'jb-toybox' ); ?></button></span>
		</div>
	</div>
	<p class="books__status t-readout" data-books-status role="status"></p>
	<ol class="books__list" data-books-list>
		<?php
		foreach ( $books as $book ) :
			$shelf = $shelves[ $book['shelf'] ] ?? null;
			// Thickness comes from the page count; height varies a little by title (by series name for a series, so a
			// set stands at one height), so it stays the same each visit.
			$hash  = crc32( $book['series'] ? $book['series'] : $book['title'] );
			$width = $book['pages'] ? min( 5.4, max( 2.9, 2.2 + $book['pages'] / 190 ) ) : 3.4;
			// On the spine: the title without its subtitle or a bracketed second title, unless the part before the
			// colon is just the series name ("Commune: Book Two"), when the whole title is kept.
			$short = trim( preg_replace( '/:.*$|\s*\(.*\)$/', '', $book['title'] ) );
			if ( '' === $short || ( $book['series'] && 0 === strcasecmp( $short, $book['series'] ) && false !== strpos( $book['title'], ':' ) ) ) {
				$short = trim( preg_replace( '/\s*\(.*\)$/', '', $book['title'] ) );
			}
			?>
		<li class="book" data-shelf="<?php echo esc_attr( $book['shelf'] ); ?>" data-part="<?php echo esc_attr( $shelf ? $shelf['part'] : 'paper' ); ?>" data-order="<?php echo (int) $book['order']; ?>" data-year="<?php echo (int) $book['year']; ?>" data-pages="<?php echo (int) $book['pages']; ?>" data-series="<?php echo esc_attr( $book['series'] ); ?>" data-num="<?php echo esc_attr( (string) $book['num'] ); ?>"<?php echo $book['cover'] ? ' data-cover="' . esc_url( jb_book_cover_url( $book['cover'] ) ) . '"' : ''; ?> data-title="<?php echo esc_attr( preg_replace( '/^(the|a|an)\s+/i', '', $book['title'] ) ); ?>" data-author="<?php echo esc_attr( jb_book_surname( $book['author'] ) ); ?>" data-h="<?php echo esc_attr( ( 84 + $hash % 17 ) / 100 ); ?>" style="--h:<?php echo esc_attr( 84 + $hash % 17 ); ?>%;--w:<?php echo esc_attr( round( $width, 2 ) ); ?>rem<?php echo $book['spine'] ? esc_attr( ';--c:' . strtok( $book['spine'], ' ' ) . ';--on:' . substr( $book['spine'], 8 ) ) : ''; ?>">
			<a class="book__link" href="<?php echo esc_url( jb_book_url( $book, '' ) ); ?>" target="_blank" rel="noopener">
				<span class="book__title"><?php echo esc_html( $short ); ?></span>
				<span class="book__author"><?php echo esc_html( $book['author'] ); ?></span>
				<?php if ( $shelf ) : ?>
				<span class="book__call" aria-hidden="true"><span><?php echo esc_html( $shelf['code'] ); ?></span><span><?php echo esc_html( jb_book_cutter( $book['author'] ) ); ?></span></span>
				<?php endif; ?>
				<?php if ( $book['series'] ) : ?>
				<span class="book__num"><?php echo esc_html( $book['series'] . ( $book['num'] && floor( $book['num'] ) == $book['num'] ? ' · ' . (int) $book['num'] : '' ) ); // phpcs:ignore Universal.Operators.StrictComparisons ?></span>
				<?php endif; ?>
			</a>
			<div class="book__inside" hidden>
				<div class="book__page book__page--left">
					<p class="book__kicker t-readout"><?php echo esc_html( $shelf ? $shelf['label'] : '' ); ?></p>
					<h2 class="book__heading"><?php echo esc_html( $book['title'] ); ?></h2>
					<p class="book__by"><?php echo esc_html( $book['author'] ); ?></p>
					<dl class="book__facts">
						<?php if ( $book['series'] ) : ?>
						<div><dt><?php esc_html_e( 'Series', 'jb-toybox' ); ?></dt><dd><?php echo esc_html( $book['series'] . ( $book['num'] && floor( $book['num'] ) == $book['num'] ? ', book ' . (int) $book['num'] : '' ) ); // phpcs:ignore Universal.Operators.StrictComparisons ?></dd></div>
						<?php endif; ?>
						<?php if ( $book['year'] ) : ?>
						<div><dt><?php esc_html_e( 'First published', 'jb-toybox' ); ?></dt><dd><?php echo (int) $book['year']; ?></dd></div>
						<?php endif; ?>
						<?php if ( $book['pages'] ) : ?>
							<?php /* translators: %s: number of pages. */ ?>
						<div><dt><?php esc_html_e( 'Length', 'jb-toybox' ); ?></dt><dd><?php echo esc_html( sprintf( __( 'About %s pages in print', 'jb-toybox' ), number_format_i18n( $book['pages'] ) ) ); ?></dd></div>
						<?php endif; ?>
					</dl>
				</div>
				<div class="book__page book__page--right">
					<?php if ( $book['summary'] ) : ?>
					<div class="book__summary"><h3 class="book__label t-readout"><?php esc_html_e( 'What it\'s about', 'jb-toybox' ); ?></h3><?php echo wp_kses_post( wpautop( esc_html( $book['summary'] ) ) ); ?></div>
					<?php endif; ?>
					<?php if ( $book['note'] ) : ?>
					<div class="book__note"><h3 class="book__label t-readout"><?php esc_html_e( 'Why I\'d suggest it', 'jb-toybox' ); ?></h3><?php echo wp_kses_post( wpautop( esc_html( $book['note'] ) ) ); ?></div>
					<?php endif; ?>
					<p class="book__links">
						<a class="btn" href="<?php echo esc_url( jb_book_url( $book, '' ) ); ?>" target="_blank" rel="noopener"><?php esc_html_e( 'Listen on Audible ↗', 'jb-toybox' ); ?></a>
						<a class="btn btn--small" href="<?php echo esc_url( jb_book_amazon_url( $book, $tag ) ); ?>" target="_blank" rel="noopener<?php echo $tag ? ' sponsored' : ''; ?>"><?php esc_html_e( 'Find it on Amazon ↗', 'jb-toybox' ); ?></a>
					</p>
				</div>
			</div>
		</li>
		<?php endforeach; ?>
	</ol>
	<p class="books__credit"><?php
		/* translators: %s: link to Open Library. */
		printf( esc_html__( 'Cover pictures from %s.', 'jb-toybox' ), '<a href="https://openlibrary.org/">Open Library</a>' );
	?></p>
	<?php if ( $tag ) : ?>
	<p class="books__disclosure"><?php esc_html_e( 'The Amazon links are affiliate links. If you buy something through one, I may earn a small commission. It costs you nothing extra.', 'jb-toybox' ); ?></p>
	<?php endif; ?>
</section>
	<?php
}

/**
 * The name to sort an author by: the last word, unless the name ends in Jr. or similar.
 *
 * @param string $author Author as written.
 * @return string
 */
function jb_book_cutter( $author ) {
	$parts = preg_split( '/\s+/', trim( preg_replace( '/,?\s+(jr\.?|sr\.?|ii|iii|iv)$/i', '', $author ) ) );
	return strtoupper( substr( preg_replace( '/[^a-z]/i', '', (string) end( $parts ) ), 0, 3 ) );
}

/**
 * A spine's two colours, "#rrggbb #rrggbb" (the spine, then its lettering), or '' if not that.
 *
 * @param string $value Entered value.
 * @return string
 */
function jb_book_spine( $value ) {
	return preg_match( '/^\s*(#[0-9a-f]{6})[\s,]+(#[0-9a-f]{6})\s*$/i', (string) $value, $m ) ? strtolower( $m[1] . ' ' . $m[2] ) : '';
}

/**
 * The surname sort key.
 *
 * @param string $author Author.
 * @return string
 */
function jb_book_surname( $author ) {
	$parts = preg_split( '/\s+/', trim( preg_replace( '/,?\s+(jr\.?|sr\.?|ii|iii|iv)$/i', '', $author ) ) );
	return strtolower( end( $parts ) . ' ' . $author );
}
