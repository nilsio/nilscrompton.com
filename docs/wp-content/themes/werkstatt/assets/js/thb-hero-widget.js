/**
 * THB Hero Widget - Frontend JavaScript
 * Handles: Slick slider, Ken Burns effect, canvas particle effects, parallax, scroll arrow.
 */
;(function ($) {
	'use strict';

	// ===========================================================================
	// Slick Slider (type: slider / kenburns)
	// ===========================================================================
	function initHeroSliders() {
		$('.thb-hero-slider').each(function () {
			var $slider  = $(this);
			var autoplay = parseInt($slider.data('autoplay'), 10) || 4000;
			var speed    = parseInt($slider.data('speed'),    10) || 800;
			var effect   = $slider.data('effect') || 'fade';
			var dots     = $slider.data('dots') === 1;
			var kenburns = $slider.data('kenburns') === 1;

			if ($slider.hasClass('slick-initialized')) { return; }

			$slider.slick({
				autoplay      : true,
				autoplaySpeed : autoplay,
				speed         : kenburns ? 1200 : speed,
				fade          : effect !== 'slide',
				cssEase       : 'ease-in-out',
				arrows        : false,
				dots          : dots,
				pauseOnHover  : false,
			});

			if (kenburns) {
				applyKenBurns($slider);
				$slider.on('beforeChange', function (e, slick, currentSlide, nextSlide) {
					var $next = $(slick.$slides[nextSlide]);
					resetKenBurns($next);
					setTimeout(function () { playKenBurns($next); }, 50);
				});
				// Start on first slide.
				playKenBurns($(this).find('.slick-slide').first());
			}
		});
	}

	// ===========================================================================
	// Ken Burns effect via CSS animation
	// ===========================================================================
	var KB_STYLE_INJECTED = false;
	function injectKenBurnsStyles() {
		if (KB_STYLE_INJECTED) { return; }
		KB_STYLE_INJECTED = true;
		var css = '@keyframes thb-kenburns { 0% { transform: scale(1) translate(0,0); } 100% { transform: scale(1.08) translate(1%, 1%); } }' +
			'.thb-kb-active { animation: thb-kenburns 6s ease forwards; }';
		$('<style>').text(css).appendTo('head');
	}

	function applyKenBurns($slider) {
		injectKenBurnsStyles();
	}

	function resetKenBurns($slide) {
		$slide.find('.hero-slide').removeClass('thb-kb-active');
	}

	function playKenBurns($slide) {
		injectKenBurnsStyles();
		$slide.find('.hero-slide').addClass('thb-kb-active');
	}

	// ===========================================================================
	// Canvas Particle Effect
	// ===========================================================================
	function initParticles() {
		$('.thb-hero-widget .hero-particles').each(function () {
			var canvas  = this;
			var effect  = $(canvas).data('effect') || 'dots';
			var color   = $(canvas).data('color') || 'rgba(255,255,255,0.7)';
			var ctx     = canvas.getContext('2d');
			var $parent = $(canvas).closest('.thb-hero-widget');

			function resize() {
				canvas.width  = $parent.outerWidth()  || window.innerWidth;
				canvas.height = $parent.outerHeight() || window.innerHeight;
			}
			resize();
			$(window).on('resize.thb-hero-particles', resize);

			var particles = [];
			var count     = effect === 'rain' ? 100 : (effect === 'snow' ? 80 : 60);

			for (var i = 0; i < count; i++) {
				particles.push(makeParticle(effect, canvas.width, canvas.height));
			}

			function makeParticle(type, w, h) {
				var speed = type === 'rain' ? (3 + Math.random() * 5) : (0.5 + Math.random() * 1.5);
				return {
					x     : Math.random() * w,
					y     : Math.random() * h,
					r     : type === 'dots' ? (1 + Math.random() * 2) : (3 + Math.random() * 5),
					vx    : type === 'rain'  ? (Math.random() - 0.3) * 0.5 : (Math.random() - 0.5) * 0.3,
					vy    : speed,
					alpha : 0.4 + Math.random() * 0.6,
				};
			}

			var animFrame;
			function draw() {
				ctx.clearRect(0, 0, canvas.width, canvas.height);
				ctx.fillStyle = color;
				ctx.strokeStyle = color;

				particles.forEach(function (p) {
					ctx.globalAlpha = p.alpha;
					if (effect === 'dots' || effect === 'snow') {
						ctx.beginPath();
						ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
						ctx.fill();
					} else if (effect === 'bubbles') {
						ctx.beginPath();
						ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
						ctx.stroke();
					} else if (effect === 'rain') {
						ctx.beginPath();
						ctx.moveTo(p.x, p.y);
						ctx.lineTo(p.x + p.vx * 5, p.y + p.vy * 5);
						ctx.lineWidth = 1;
						ctx.stroke();
					}
					p.x += p.vx;
					p.y += p.vy;
					if (p.y > canvas.height + 10) {
						p.y = -10;
						p.x = Math.random() * canvas.width;
					}
					if (p.x > canvas.width + 10) { p.x = -10; }
					if (p.x < -10) { p.x = canvas.width + 10; }
				});
				ctx.globalAlpha = 1;
				animFrame = requestAnimationFrame(draw);
			}
			draw();
		});
	}

	// ===========================================================================
	// Per-Slide Content Sync (type: slider / kenburns with slide data-attrs)
	// ===========================================================================
	function initSlideContent() {
		$('.thb-hero-slider[data-slide-content="1"]').each(function () {
			var $slider  = $(this);
			var $widget  = $slider.closest('.thb-hero-widget');
			var $content = $widget.find('.hero-content-inner');

			if ( !$content.length ) { return; }

			/**
			 * Read content data-attributes from a Slick slide wrapper.
			 * Slick wraps each slide in its own .slick-slide div; the actual
			 * .hero-slide lives one level inside.
			 */
			function getSlideData( $slickSlide ) {
				var $s = $slickSlide.find('.hero-slide').first();
				return {
					title   : $s.data('slide-title')    || '',
					subtitle: $s.data('slide-subtitle')  || '',
					badge   : $s.data('slide-badge')     || '',
					btnText : $s.data('slide-btn-text')  || '',
					btnUrl  : $s.data('slide-btn-url')   || '',
					hAlign  : $s.data('slide-h-align')   || '',
					vAlign  : $s.data('slide-v-align')   || '',
				};
			}

			/**
			 * Push new slide data into the content area DOM elements.
			 * Only touch elements that actually exist in the rendered HTML.
			 */
			function applySlideData( data ) {
				var $title    = $content.find('.hero-title');
				var $subtitle = $content.find('.hero-subtitle');
				var $badge    = $content.find('.hero-badge');
				var $btn      = $content.find('.hero-btn').first();

				if ( $title.length ) {
					// Preserve any Typed.js span; if present, update the text node before it
					var $typed = $title.find('.thb-typed');
					if ( $typed.length ) {
						// Replace the text node (first child) only
						$title[0].childNodes[0].nodeValue = data.title ? data.title + ' ' : '';
					} else {
						$title.text( data.title );
					}
				}

				if ( $subtitle.length ) { $subtitle.text( data.subtitle ); }

				if ( $badge.length ) {
					$badge.text( data.badge );
					$badge.toggle( data.badge !== '' );
				}

				if ( $btn.length ) {
					if ( data.btnText ) {
						$btn.text( data.btnText );
						$btn.attr( 'href', data.btnUrl || '#' );
						$btn.closest('.hero-btn-group').show();
					} else {
						$btn.closest('.hero-btn-group').hide();
					}
				}

				// Swap horizontal / vertical alignment classes on the widget.
				// This runs while content is invisible (during fade-out),
				// so the position shifts without any visible jump.
				if ( data.hAlign ) {
					$widget
						.removeClass('content-left content-center content-right')
						.addClass('content-' + data.hAlign);
				}
				if ( data.vAlign ) {
					$widget
						.removeClass('valign-top valign-middle valign-bottom')
						.addClass('valign-' + data.vAlign);
				}
			}

			// Hook into Slick's beforeChange to swap content with a fade transition
			$slider.on('beforeChange.thbSlide', function ( e, slick, currentSlide, nextSlide ) {
				var data = getSlideData( $( slick.$slides[ nextSlide ] ) );

				// 1. Fade out
				$content.addClass('thb-slide-out').removeClass('thb-slide-in');

				// 2. After CSS transition (≈ 280ms), swap content and fade in
				setTimeout(function () {
					applySlideData( data );
					$content.removeClass('thb-slide-out').addClass('thb-slide-in');

					// Remove the in-class after the animation so it can re-trigger next time
					setTimeout(function () {
						$content.removeClass('thb-slide-in');
					}, 420);
				}, 300);
			});
		});
	}

	// ===========================================================================
	// Scroll Arrow — smooth scroll to next section
	// ===========================================================================
	function initScrollArrows() {
		$(document).on('click', '.hero-scroll-arrow[data-scroll-to="next"]', function (e) {
			e.preventDefault();
			
			// If fullPage.js is active, use its native navigation
			if (typeof $.fn.fullpage !== 'undefined' && ($('#thb_fullscreen_rows').length || $('.fp-section').length)) {
				$.fn.fullpage.moveSectionDown();
				return;
			}

			var $hero = $(this).closest('.thb-hero-widget');
			var $next = $hero.next();
			if (!$next.length) {
				$next = $hero.closest('.wpb_row').next(); // Fallback if widget is alone in a row
			}
			if ($next.length) {
				$('html, body').animate({ scrollTop: $next.offset().top }, 700, 'swing');
			}
		});
	}

	// ===========================================================================
	// Fullpage overflow hack 
	// ===========================================================================
	function fixFullpageOverflow() {
		// If hero is placed in a Fullpage.js layout (like Full-Screen Portfolio)
		// WPBakery wrappers add margin-bottom that makes height > 100vh
		// This activates IScroll which intercepts mousewheel, breaking the one-scroll UX.
		if ($('#thb_fullscreen_rows').length || $('.fp-section').length) {
			$('.thb-hero-widget.hero-height-fullscreen').each(function () {
				$(this).parentsUntil('.fp-section').css({
					'margin-bottom': 0,
					'padding-bottom': 0
				});
				$(this).css('margin-bottom', 0);
			});
		}
	}

	// ===========================================================================
	// Typewriter (Typed.js)
	// ===========================================================================
	function initTypewriter() {
		$('.thb-hero-widget [data-typed]').each(function () {
			var $el     = $(this);
			if ( $el.data('thb-typed-init') ) { return; }  // already initialised
			var raw     = $el.data('typed');   // jQuery auto-parses JSON → may already be an array
			var strings = [];

			if ( Array.isArray(raw) ) {
				strings = raw;
			} else if ( typeof raw === 'string' && raw.length ) {
				try { strings = JSON.parse(raw); } catch (e) { return; }
			}

			if ( !strings.length ) { return; }

			if ( typeof Typed === 'undefined' ) { return; }

			var baseText = $el.text().trim();
			$el.html(baseText + ' <span class="thb-typed"></span>');

			var typedSpeed  = parseInt($el.data('typed-speed'), 10) || 60;
			var typedBack   = parseInt($el.data('typed-back'),  10) || 40;
			var typedDelay  = parseInt($el.data('typed-delay'), 10) || 2000;
			var typedCursor = $el.data('typed-cursor') !== undefined ? String($el.data('typed-cursor')) : '|';

			$el.data('thb-typed-init', true);
			new Typed($el.find('.thb-typed')[0], {
				strings        : strings,
				typeSpeed      : typedSpeed,
				backSpeed      : typedBack,
				backDelay      : typedDelay,
				cursorChar     : typedCursor,
				loop           : true,
				smartBackspace : true,
			});
		});
	}

	// ===========================================================================
	// Word Rotator
	// ===========================================================================
	function initWordRotator() {
		$('.thb-rotator').each(function () {
			var $el     = $(this);
			if ( $el.data('thb-rot-init') ) { return; }  // already initialised
			var $widget = $el.closest('.thb-hero-widget');
			var words   = $el.data('rotator-words');
			var anim    = $el.data('rotator-animation') || 'slideUp';
			var speed   = parseInt($el.data('rotator-speed'), 10) || 2000;

			if ( Array.isArray(words) ) {
				// already parsed by jQuery
			} else if ( typeof words === 'string' ) {
				try { words = JSON.parse(words); } catch(e) { return; }
			} else { return; }

			if ( !words.length ) { return; }

			if ( 'fade' === anim ) { $widget.addClass('thb-rot-fade'); }
			if ( 'flip' === anim ) { $widget.addClass('thb-rot-flip'); }

			$el.data('thb-rot-init', true);
			$el.text(words[0]);
			var i = 1;

			setInterval(function () {
				$el.addClass('thb-rot-out');
				setTimeout(function () {
					$el.text(words[i % words.length]);
					i++;
					$el.removeClass('thb-rot-out').addClass('thb-rot-in');
					setTimeout(function () { $el.removeClass('thb-rot-in'); }, 500);
				}, 300);
			}, speed);
		});
	}

	// ===========================================================================
	// Init on document ready
	// ===========================================================================
	$(document).ready(function () {
		initHeroSliders();
		initSlideContent();
		initParticles();
		initScrollArrows();
		initTypewriter();
		initWordRotator();
		fixFullpageOverflow();

		// Force snap_rows / jarallax / fullpage to re-measure once everything is laid out.
		// Hero canvas resize, jarallax wrapping, and webfont metrics all settle slightly
		// after document.ready, and the snap_rows module caches offset().top on init.
		$(window).trigger('resize');

		// Re-init after WPBakery frontend editor re-renders an element.
		if ( window.vc && window.vc.events ) {
			window.vc.events.on('afterRender', function () {
				initHeroSliders();
				initParticles();
				initTypewriter();
				initWordRotator();
				fixFullpageOverflow();
				$(window).trigger('resize');
			});
		}
	});

})(jQuery);
