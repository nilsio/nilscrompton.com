/**
 * Werkstatt Row Animation System — GSAP ScrollTrigger Engine (Step 1)
 * Identical implementation for Row, Content, and Background animations.
 *
 * Supports:
 *  - Target routing: Content and Background (parent), Content only, Background only
 *  - Direction: Start mode (transformed -> natural) and End mode (natural -> transformed)
 *  - Properties: scale, translateX/Y, blur, rotate, perspective, borderRadius, opacity
 *  - Zero-FOUC gsap.set() reinforcement
 *  - Safe Scroll (prevents hiding content taller than viewport)
 *  - Device controls (disable_mobile / disable_tablet)
 *  - WPBakery editor bypass
 *  - Debounced resize refresh
 */
;(function ($) {
	'use strict';

	if (typeof window.gsap === 'undefined') { return; }
	var gsap = window.gsap;
	if (!window.ScrollTrigger) { return; }
	gsap.registerPlugin(window.ScrollTrigger);
	var ST = window.ScrollTrigger;

	// ─────────────────────────────────────────────────────────────────────────
	// EDITOR DETECTION (WPBakery frontend & backend editors)
	// ─────────────────────────────────────────────────────────────────────────
	function isEditorContext() {
		try {
			var p = new URLSearchParams(window.location.search);
			return (
				p.get('vc_editable') !== null ||
				p.get('vc_inline')   !== null ||
				p.get('vc_action')   === 'vc_inline' ||
				document.body.classList.contains('vc_editor') ||
				document.body.classList.contains('compose-mode')
			);
		} catch(e) { return false; }
	}

	if (isEditorContext()) {
		document.querySelectorAll('.scroll-trigger-el').forEach(function(el) {
			el.style.removeProperty('--row-anim-transform');
			el.style.removeProperty('--row-anim-filter');
			el.style.removeProperty('--row-anim-border-radius');
			el.style.removeProperty('--row-anim-opacity');
			el.style.removeProperty('--row-anim-clip-path');
			el.style.removeProperty('--row-anim-visibility');
		});
		return;
	}

	// ─────────────────────────────────────────────────────────────────────────
	// BREAKPOINT DETECTION
	// ─────────────────────────────────────────────────────────────────────────
	function isMobile() {
		return window.matchMedia('(max-width: 569px)').matches;
	}
	function isTablet() {
		return window.matchMedia('(min-width: 570px) and (max-width: 959px)').matches;
	}

	// ─────────────────────────────────────────────────────────────────────────
	// UTILITIES
	// ─────────────────────────────────────────────────────────────────────────
	function attr(el, name, fallback) {
		var v = el.getAttribute(name);
		return (v !== null && v !== '') ? v : fallback;
	}
	function numAttr(el, name, fallback) {
		var v = parseFloat(attr(el, name, fallback));
		return isNaN(v) ? fallback : v;
	}

	// ─────────────────────────────────────────────────────────────────────────
	// MAIN ENGINE INIT
	// ─────────────────────────────────────────────────────────────────────────
	function initRowAnimations() {
		// Find all animated row elements
		var elements = document.querySelectorAll('[data-sticky-trigger="scroll-trigger"]');
		if (!elements.length) { return; }

		elements.forEach(function(el) {

			// Determine animated target based on data-anim-els
			var targetMode = attr(el, 'data-anim-els', ''); // '' = both, 'content' = content, 'bg' = bg
			var animTarget = el;

			if (targetMode === 'content') {
				// The element itself is already .scroll-trigger-content or we find it inside
				if (el.classList.contains('scroll-trigger-content')) {
					animTarget = el;
				} else {
					var innerContent = el.querySelector('.scroll-trigger-content');
					if (innerContent) { animTarget = innerContent; }
				}
			} else if (targetMode === 'bg') {
				// Background target: find the background element inside the row.
				// Priority 1: Synthetic .thb-anim-bg-layer injected by PHP (carries the vc_custom_ background)
				// Priority 2: Video/overlay elements (.thb_video_bg, .vc_video-bg-container, etc.)
				var bgEl = el.querySelector('.thb-anim-bg-layer, .thb_video_overlay, .vc_video-bg-container, .thb_video_bg, .thb-row-overlay');
				if (bgEl) {
					animTarget = bgEl;
					// Add animation classes to the bg element so the CSS rules apply only to it
					animTarget.classList.add('scroll-trigger-el', 'scroll-trigger-bg');
					// Copy responsive flags from the row to the bg element for tablet/mobile checks
					if (el.classList.contains('scroll-trigger-el-mobile')) { animTarget.classList.add('scroll-trigger-el-mobile'); }
					if (el.classList.contains('scroll-trigger-el-tablet')) { animTarget.classList.add('scroll-trigger-el-tablet'); }
				} else {
					// No bg element found (row has no background image/video) — skip animation
					return;
				}
			} else if (el.hasAttribute('data-hscroll')) {
				// For pinned horizontal scroll rows, animate inner column wrapper instead of pinned row itself
				var innerCol = el.querySelector('.wpb_column') || el;
				animTarget = innerCol;
			}

			// Device check — always read from the row element (el) since
			// responsive classes are placed on the row by PHP, not on the bg child.
			var hasMobileClass = el.classList.contains('scroll-trigger-el-mobile');
			var hasTabletClass = el.classList.contains('scroll-trigger-el-tablet');

			if (isMobile() && !hasMobileClass) { return; }
			if (isTablet() && !hasTabletClass) { return; }

			// Read configuration
			var state       = attr(el, 'data-anim-state', '');
			var scaleVal    = numAttr(el, 'data-anim-scale', 100);
			var opacityVal  = numAttr(el, 'data-anim-opacity', 100);
			var blurVal     = numAttr(el, 'data-anim-blur', 0);
			var xVal        = numAttr(el, 'data-anim-x', 0);
			var yVal        = numAttr(el, 'data-anim-y', 0);
			var rotateVal   = numAttr(el, 'data-anim-rotate', 0);
			var perspVal    = numAttr(el, 'data-anim-perspective', 0);
			var radiusNum   = numAttr(el, 'data-anim-radius', 0);
			var radiusUnit  = attr(el, 'data-anim-radius-unit', 'px');
			var origin      = attr(el, 'data-anim-origin', 'center');
			var offsetTop   = numAttr(el, 'data-anim-top', 100);
			var offsetBot   = numAttr(el, 'data-anim-bottom', 0);
			var safe        = attr(el, 'data-anim-safe', '') === 'yes';
			var ease        = attr(el, 'data-anim-ease', 'none');
			var triggerEdge = attr(el, 'data-anim-start', '');
			var completeAt  = numAttr(el, 'data-anim-complete-at', 0);

			// Safe scroll check
			if (safe && el.offsetHeight >= window.innerHeight) {
				animTarget.setAttribute('data-revealed', 'true');
				gsap.set(animTarget, { clearProps: 'all' });
				return;
			}

			// Transform construction
			var scaleFactor   = scaleVal / 100;
			var opacityFactor = opacityVal / 100;
			var finalPersp    = (rotateVal !== 0) ? 0 : perspVal;

			var transformedState = {};
			if (scaleFactor !== 1)   { transformedState.scale    = scaleFactor; }
			if (opacityFactor < 1)   { transformedState.opacity  = opacityFactor; }
			if (xVal !== 0)          { transformedState.x        = xVal + 'vw'; }
			if (yVal !== 0)          { transformedState.y        = yVal + 'vh'; }
			if (rotateVal !== 0)     { transformedState.rotation = rotateVal; }
			if (finalPersp !== 0) {
				transformedState.rotationX            = finalPersp + 0.001; // +0.001 context fix
				transformedState.transformPerspective = '100vw';
			}
			if (radiusNum > 0) {
				transformedState.borderRadius = radiusNum + radiusUnit;
			}
			transformedState.transformOrigin = origin;

			// Natural resting state
			var naturalState = {
				scale           : 1,
				opacity         : 1,
				x               : 0,
				y               : 0,
				rotation        : 0,
				rotationX       : 0,
				borderRadius    : '0' + radiusUnit,
				transformOrigin : origin,
			};
			if (finalPersp !== 0) {
				naturalState.transformPerspective = '100vw';
			}

			// ── ScrollTrigger timing ─────────────────────────────────────────────────
			// Timing depends on animation mode:
			//
			// START mode (row enters blurred/scaled → resolves to natural):
			//   stStart: row enters from below (top 90% by default)
			//   stEnd  : row's CENTER reaches viewport CENTER → content is fully in view
			//
			// EXIT mode (row is natural → transforms as it exits):
			//   stStart: row is well-visible (top 50%) → start exit transform
			//   stEnd  : slightly past top of viewport → row has exited, fully transformed
			//
			// User override: if offsetBot > 0, use the manual 'top (100 - offsetBot)%' end.
			// ─────────────────────────────────────────────────────────────────────
			var stStart, stEnd;
			if (offsetBot > 0) {
				// Manual scroll-length override — user controls end point explicitly
				stStart = (triggerEdge === 'bottom' ? 'bottom ' : 'top ') + offsetTop + '%';
				stEnd   = 'top ' + (100 - offsetBot) + '%';
			} else if (state === 'end') {
				// EXIT mode: row starts natural, transforms as it leaves viewport
				stStart = 'top 50%';
				stEnd   = 'top -20%';
			} else {
				// START mode: row enters transformed, resolves to natural as it enters.
				//
				// End point = row-size-relative:
				//   completeAt 0  → default: 100% of row visible (auto)
				//   completeAt N  → N% of the row's own height is visible in viewport
				//
				// Formula: endTopPct = 100 - (targetPct/100) × (rowHeight/vpHeight) × 100
				//   Naturally caps at top 0% for rows taller than the viewport.
				//
				// User override: if offsetBot > 0, use the manual 'top (100 - offsetBot)%' end.
				// ─────────────────────────────────────────────────────────────────────
				var targetPct  = (completeAt > 0) ? completeAt : 100;
				var endTopPct  = 100 - (targetPct / 100) * (el.offsetHeight / window.innerHeight) * 100;
				endTopPct      = Math.max(0, parseFloat(endTopPct.toFixed(2)));
				stStart = (triggerEdge === 'bottom' ? 'bottom ' : 'top ') + offsetTop + '%';
				stEnd   = 'top ' + endTopPct + '%';
			}

			// ── Blur: numeric proxy tween ────────────────────────────────────────
			// GSAP cannot interpolate filter strings (e.g. 'blur(12px)' -> 'blur(0px)').
			// Solution: tween a plain numeric proxy {blur: N} and write the CSS custom
			// property --row-anim-filter on every tick. The CSS rule already reads it:
			//   filter: var(--row-anim-filter, none);
			// ─────────────────────────────────────────────────────────────────────
			if (blurVal > 0) {
				// Apply initial inline value for zero-FOUC (Start mode)
				if (state !== 'end') {
					animTarget.style.setProperty('--row-anim-filter', 'blur(' + blurVal + 'px)');
				}

				var blurProxy = { blur: (state === 'end') ? 0 : blurVal };
				var blurFromVal = (state === 'end') ? 0 : blurVal;
				var blurToVal   = (state === 'end') ? blurVal : 0;

				gsap.fromTo(
					blurProxy,
					{ blur: blurFromVal },
					{
						blur          : blurToVal,
						ease          : ease || 'none',
						scrollTrigger : {
							trigger : el,
							start   : stStart,
							end     : stEnd,
							scrub   : true,
						},
						onUpdate : function() {
							animTarget.style.setProperty('--row-anim-filter', 'blur(' + blurProxy.blur.toFixed(2) + 'px)');
						},
					}
				);
			}

			var stConfig = {
				trigger : el,
				start   : stStart,
				end     : stEnd,
				scrub   : true,
			};

			// Only fire the main tween if there are non-blur properties to animate
			var hasNonBlurProps = (
				scaleFactor !== 1 ||
				opacityFactor < 1 ||
				xVal !== 0 ||
				yVal !== 0 ||
				rotateVal !== 0 ||
				finalPersp !== 0 ||
				radiusNum > 0
			);

			if (hasNonBlurProps) {
				if (state === 'end') {
					// End mode: natural -> transformed as row exits
					gsap.fromTo(animTarget, naturalState, Object.assign({}, transformedState, {
						ease          : ease || 'none',
						scrollTrigger : stConfig,
					}));
				} else {
					// Start mode: transformed -> natural as row enters
					gsap.set(animTarget, transformedState);

					gsap.fromTo(animTarget, transformedState, Object.assign({}, naturalState, {
						ease          : ease || 'none',
						scrollTrigger : stConfig,
					}));
				}
			}

			// onEnter marker for Start mode
			if (state !== 'end') {
				ST.create({
					trigger : el,
					start   : 'top 100%',
					onEnter : function() { animTarget.setAttribute('data-revealed', 'true'); },
				});
			}

		}); // end elements.forEach

	} // end initRowAnimations

	// ─────────────────────────────────────────────────────────────────────────
	// STACKING CARDS (INNER ROWS) INIT
	// Uses GSAP ScrollTrigger pin — identical to HTML preview behaviour.
	// Each card pins sequentially as it scrolls up from below, identical
	// to the inner-rows stacking effect.
	// ─────────────────────────────────────────────────────────────────────────
	function initStackingCards() {
		var parents = document.querySelectorAll('[data-sticky-trigger="inner-rows"]');
		if (!parents.length) { return; }

		parents.forEach(function(parentRow) {
			// Responsive checks
			if (attr(parentRow, 'data-anim-disable-mobile', '') === 'yes' && isMobile()) { return; }
			if (attr(parentRow, 'data-anim-disable-tablet', '') === 'yes' && isTablet()) { return; }

			// Find all .vc_inner inner rows inside this parent row
			var cards = Array.prototype.slice.call(parentRow.querySelectorAll('.vc_inner'));
			if (cards.length < 2) { return; }

			var baseTopOffset = numAttr(parentRow, 'data-stacking-top', 80);
			var stepOffset    = numAttr(parentRow, 'data-stacking-step', 30);
			var scaleStep     = numAttr(parentRow, 'data-stacking-scale', 4) / 100;
			var dimOpacity    = numAttr(parentRow, 'data-stacking-dim', 70) / 100;
			var totalCards    = cards.length;

			// Remove overflow constraints from intermediate containers
			// (required for GSAP position:fixed during pin phase)
			[
				parentRow.querySelector('.wpb_column'),
				parentRow.querySelector('.vc_column-inner'),
				parentRow.querySelector('.wpb_wrapper')
			].forEach(function(el) {
				if (el) { el.style.overflow = 'visible'; }
			});

			// Pre-calculate natural heights so we can set wrapper minHeight
			// BEFORE pinning starts. This prevents the wrapper from collapsing
			// when cards are removed from flow by pinSpacing:false.
			var wrapper = parentRow.querySelector('.wpb_wrapper');
			var totalHeight = 0;
			cards.forEach(function(card) { totalHeight += card.offsetHeight; });
			if (wrapper) {
				wrapper.style.minHeight = totalHeight + 'px';
			}

			cards.forEach(function(card, index) {
				var currentOffset = baseTopOffset + (index * stepOffset);

				card.classList.add('thb-stacking-card');
				card.style.zIndex = index + 1;

				// Pin each card at its progressive top offset until the parent ends
				ST.create({
					trigger      : card,
					start        : 'top top+=' + currentOffset + 'px',
					endTrigger   : parentRow,
					end          : 'bottom bottom',
					pin          : true,
					pinSpacing   : false,
					anticipatePin: 1
				});

				// Scale down + dim this card as the next card scrolls over it
				if (index < totalCards - 1) {
					var nextCard    = cards[index + 1];
					var targetScale = Math.max(0.5, 1 - ((totalCards - index - 1) * scaleStep));

					gsap.to(card, {
						scale        : targetScale,
						opacity      : dimOpacity,
						ease         : 'none',
						scrollTrigger: {
							trigger : nextCard,
							start   : 'top bottom-=100px',
							end     : 'top top+=' + (currentOffset + 60) + 'px',
							scrub   : true
						}
					});
				}
			});
		});
	}


	// ─────────────────────────────────────────────────────────────────────────
	// HORIZONTAL SCROLL ROW INIT
	// Pins rows with data-hscroll="true". Finds the slide panels inside:
	// - Case 1: Multiple inner rows (.vc_inner) -> .wpb_wrapper is track, each inner row is a panel
	// - Case 2: Single inner row (.vc_inner) with columns -> .thb-row-clip is track, each column is a panel
	// - Case 3: Direct columns inside outer row -> wraps columns in .thb-hscroll-track
	// Smoothly scrubs the track horizontally as user scrolls down.
	// Completely independent of css_animation — both can run on the same row.
	// ─────────────────────────────────────────────────────────────────────────
	function initHorizontalScrollRows() {
		var rows = document.querySelectorAll('[data-hscroll="true"]');
		if (!rows.length) { return; }

		document.body.classList.add('thb-has-hscroll-active');

		rows.forEach(function(row) {

			// Mobile check
			if (attr(row, 'data-hscroll-disable-mobile', '') === 'true' && isMobile()) {
				return;
			}

			var speed   = parseFloat(attr(row, 'data-hscroll-speed', '1')) || 1;
			var hasSnap = attr(row, 'data-hscroll-snap', '') === 'true';

			var track  = null;
			var panels = [];

			// ── STEP 1: Discover Track & Slide Panels ───────────────────────
			var innerRows = Array.prototype.slice.call(row.querySelectorAll('.vc_inner'));

			if (innerRows.length > 1) {
				// CASE 1: Multiple inner rows — each inner row is a horizontal slide panel
				panels = innerRows;
				track  = innerRows[0].parentElement;
			} else if (innerRows.length === 1) {
				// CASE 2: Single inner row — child columns inside it are the slide panels
				var singleInner = innerRows[0];
				var clip = singleInner.querySelector('.thb-row-clip') || singleInner;
				var innerCols = Array.prototype.slice.call(
					clip.querySelectorAll(':scope > .wpb_column, :scope > .vc_column_container, :scope > .columns')
				);
				if (innerCols.length > 1) {
					track  = clip;
					panels = innerCols;
				} else {
					// Fallback: child elements of clip (excluding overlays/styles)
					var clipChildren = Array.prototype.slice.call(clip.children).filter(function(child) {
						return !child.classList.contains('thb_video_overlay') &&
						       !child.classList.contains('vc_clearfix') &&
						       child.tagName !== 'STYLE';
					});
					if (clipChildren.length > 1) {
						track  = clip;
						panels = clipChildren;
					} else {
						// Only 1 child or single inner row: treat inner row itself as panel
						panels = innerRows;
						track  = innerRows[0].parentElement;
					}
				}
			} else {
				// CASE 3: Direct columns inside outer row (no inner rows)
				var directCols = Array.prototype.slice.call(
					row.querySelectorAll(':scope > .wpb_column, :scope > .vc_column_container, :scope > .columns')
				);
				if (directCols.length > 1) {
					panels = directCols;
					var existingTrack = row.querySelector('.thb-hscroll-track');
					if (existingTrack) {
						track = existingTrack;
					} else {
						track = document.createElement('div');
						track.className = 'thb-hscroll-track';
						directCols[0].parentNode.insertBefore(track, directCols[0]);
						directCols.forEach(function(col) { track.appendChild(col); });
					}
				}
			}

			if (!track || panels.length < 2) {
				return;
			}

			// ── STEP 2: Configure Layout Attributes & Classes ──────────────
			row.classList.add('thb-hscroll-active');
			track.setAttribute('data-hscroll-track', 'true');
			track.classList.add('thb-hscroll-track');

			// Clear overflow/width constraints on all intermediate parents between row and track
			var ancestor = track.parentElement;
			while (ancestor && ancestor !== row) {
				ancestor.style.overflow = 'visible';
				ancestor.style.maxWidth = 'none';
				ancestor.style.width    = '100%';
				ancestor = ancestor.parentElement;
			}

			// Apply horizontal track flex styles
			track.style.display    = 'flex';
			track.style.flexWrap   = 'nowrap';
			track.style.width      = 'max-content';
			track.style.minWidth   = '100%';
			track.style.boxSizing  = 'border-box';
			track.style.willChange = 'transform';

			// Format each panel as a full-viewport-width slide
			panels.forEach(function(panel) {
				panel.setAttribute('data-hscroll-panel', 'true');
				panel.classList.add('thb-hscroll-panel');
				panel.style.flexShrink = '0';
				panel.style.flexGrow   = '0';
				panel.style.width      = '100vw';
				panel.style.minWidth   = '100vw';
				panel.style.maxWidth   = '100vw';
				panel.style.boxSizing  = 'border-box';
				panel.style.float      = 'none';
			});

			// ── STEP 3: ScrollTrigger Horizontal Pin & Scrub ───────────────
			function getScrollDistance() {
				var dist = (panels.length - 1) * window.innerWidth;
				if (track && track.scrollWidth > window.innerWidth) {
					dist = Math.max(dist, track.scrollWidth - window.innerWidth);
				}
				return Math.max(0, dist);
			}

			gsap.to(track, {
				x: function() {
					return -getScrollDistance();
				},
				ease: 'none',
				scrollTrigger: {
					trigger             : row,
					start               : function() {
						var adminBar = document.getElementById('wpadminbar');
						var barH = (adminBar && window.getComputedStyle(adminBar).position === 'fixed') ? adminBar.offsetHeight : 0;
						return 'top ' + barH + 'px';
					},
					end                 : function() {
						var dist = getScrollDistance();
						return '+=' + Math.max(window.innerHeight, Math.round(dist * speed));
					},
					pin                 : true,
					pinType             : 'fixed',
					pinSpacing          : true,
					scrub               : 1,
					snap                : hasSnap && panels.length > 1
					                      ? {
					                          snapTo: 1 / (panels.length - 1),
					                          duration: 0.3,
					                          ease: 'power1.inOut'
					                        }
					                      : false,
					anticipatePin       : 1,
					invalidateOnRefresh : true,
				}
			});
		});
	}


	function init() {
		initRowAnimations();
		initStackingCards();
		initHorizontalScrollRows();
	}



	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}

	window.addEventListener('load', function() {
		ST.refresh();
	});

	var _resizeTimer;
	window.addEventListener('resize', function() {
		clearTimeout(_resizeTimer);
		_resizeTimer = setTimeout(function() {
			ST.refresh();
		}, 200);
	});

})(window.jQuery || { fn: {} });
