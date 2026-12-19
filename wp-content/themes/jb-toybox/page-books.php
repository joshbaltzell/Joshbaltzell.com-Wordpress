<?php
/**
 * The Books page (a page with the slug "books"): its title, lead and text, then the shelf from Pages → Book list
 * (inc/books.php). The shelf is wider than a page's text, so it sits below the spine-and-text layout.
 */

get_header();

while ( have_posts() ) :
	the_post();
	?>
<div class="l-shell">
	<div class="l-spine"></div>
	<article <?php post_class(); ?>>
		<header class="post-head">
			<h1 class="t-title"><?php the_title(); ?></h1>
			<?php jb_lead(); ?>
		</header>
		<div class="prose">
			<?php the_content(); ?>
		</div>
	</article>
</div>
<?php jb_books_shelf(); ?>
	<?php
endwhile;

get_footer();
