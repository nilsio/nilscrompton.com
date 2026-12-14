/**
 * THB GSAP Effects - Frontend initializers for the ScrollTrigger widget suite.
 * Widgets: thb_parallax, thb_pinned, thb_horizontal, thb_marquee, thb_mask_reveal,
 *          thb_split_reveal, thb_tilt, thb_scrub, thb_counter_plus.
 * Also renders the reading progress bar + custom cursor when enabled.
 */
;(function ($) {
	'use strict';

	if (typeof window.gsap === 'undefined') { return; }
	var gsap = window.gsap;
	if (window.ScrollTrigger) { gsap.registerPlugin(window.ScrollTrigger); }
	if (window.SplitText) { gsap.registerPlugin(window.SplitText); }
	if (window.MotionPathPlugin) { gsap.registerPlugin(window.MotionPathPlugin); }

	// ------------------------------------------------------------------
	// WPBakery Frontend Editor detection
	// ------------------------------------------------------------------
	// The WPBakery inline/frontend editor loads the live page in an <iframe>
	// with ?vc_editable=true appended. Inside that iframe, ScrollTrigger
	// cannot fire (the iframe viewport cannot scroll — scroll is handled
	// by the parent editor shell). All animations start chars at opacity:0
	// via gsap.from(), but the scroll trigger never plays them back to
	// opacity:1, so the text stays permanently invisible in the editor.
	//
	// Solution: detect the editor context once at startup, then in each
	// widget's init function skip the scrollTrigger animation and instead
	// apply the final resting state immediately with gsap.set().
	// ------------------------------------------------------------------
	function isWPBEditorContext() {
		try {
			var params = new URLSearchParams(window.location.search);
			return (
				params.get('vc_editable') !== null ||
				params.get('vc_inline')   !== null ||
				document.body.classList.contains('vc_editor') ||
				document.body.classList.contains('wpb-vc-js-status')
			);
		} catch (e) { return false; }
	}
	var _isVCEditor = isWPBEditorContext();

	// ------------------------------------------------------------------
	// 1. Parallax
	// ------------------------------------------------------------------
	function initParallax() {
		if (!window.ScrollTrigger) { return; }
		$('[data-thb-parallax="true"]').each(function () {
			var el = this;
			if (el._thbParallaxInit) { return; }
			el._thbParallaxInit = true;

			var $inner    = $(el).find('.thb-parallax-inner');
			var direction = el.getAttribute('data-direction') || 'up';
			var distance  = parseFloat(el.getAttribute('data-distance')) || 100;
			var start     = el.getAttribute('data-start') || 'top bottom';
			var end       = el.getAttribute('data-end')   || 'bottom top';

			var fromVars = {}, toVars = {};
			if (direction === 'up')    { fromVars.y =  distance; toVars.y = -distance; }
			if (direction === 'down')  { fromVars.y = -distance; toVars.y =  distance; }
			if (direction === 'left')  { fromVars.x =  distance; toVars.x = -distance; }
			if (direction === 'right') { fromVars.x = -distance; toVars.x =  distance; }

			gsap.fromTo($inner, fromVars, {
				x: toVars.x || 0,
				y: toVars.y || 0,
				ease: 'none',
				scrollTrigger: { trigger: el, start: start, end: end, scrub: true }
			});
		});
	}

	// ------------------------------------------------------------------
	// 2. Pinned Section
	// ------------------------------------------------------------------
	function initPinned() {
		if (!window.ScrollTrigger) { return; }
		$('[data-thb-pinned="true"]').each(function () {
			var el = this;
			if (el._thbPinnedInit) { return; }
			el._thbPinnedInit = true;

			var duration   = el.getAttribute('data-duration') || '100%';
			var hasProgress = el.getAttribute('data-progress') === '1';
			var $bar       = $(el).find('.thb-pinned-progress');
			var endValue   = /^\d+px$/i.test(duration) ? '+=' + duration : '+=' + duration;

			var st = {
				trigger: el,
				start: 'top top',
				end: endValue,
				pin: true,
				pinSpacing: true
			};

			if (hasProgress && $bar.length) {
				st.scrub = true;
				gsap.fromTo($bar, { scaleX: 0 }, {
					scaleX: 1,
					ease: 'none',
					transformOrigin: '0 50%',
					scrollTrigger: {
						trigger: el,
						start: 'top top',
						end: endValue,
						scrub: true
					}
				});
			}
			window.ScrollTrigger.create(st);
		});
	}

	// ------------------------------------------------------------------
	// 3. Horizontal Scroll
	// ------------------------------------------------------------------
	function initHorizontal() {
		if (!window.ScrollTrigger) { return; }
		$('[data-thb-horizontal="true"]').each(function () {
			var el = this;
			if (el._thbHorizontalInit) { return; }
			el._thbHorizontalInit = true;

			var track  = el.querySelector('.thb-horizontal-track');
			if (!track) { return; }
			var scrub  = parseFloat(el.getAttribute('data-scrub'));
			if (isNaN(scrub)) { scrub = 1; }

			gsap.to(track, {
				x: function () { return -(track.scrollWidth - el.offsetWidth); },
				ease: 'none',
				scrollTrigger: {
					trigger: el,
					pin: true,
					scrub: scrub === 0 ? true : scrub,
					end: function () { return '+=' + (track.scrollWidth - el.offsetWidth); },
					invalidateOnRefresh: true
				}
			});
		});
	}

	// ------------------------------------------------------------------
	// 4. Marquee
	// ------------------------------------------------------------------
	function initMarquee() {
		$('[data-thb-marquee="true"]').each(function () {
			var el = this;
			if (el._thbMarqueeInit) { return; }
			el._thbMarqueeInit = true;

			var $track = $(el).find('.thb-marquee-track');
			var speed  = parseFloat(el.getAttribute('data-speed')) || 20;
			var dir    = el.getAttribute('data-direction') || 'left';
			var sign   = dir === 'right' ? 1 : -1;

			var firstItem = $track.find('.thb-marquee-item').first()[0];
			if (!firstItem) { return; }

			function build() {
				var behavior = el.getAttribute('data-behavior');
				var isPingPong = behavior === 'ping-pong';
				var itemWidth = firstItem.offsetWidth;
				if (itemWidth <= 0) { return null; }

				if (isPingPong) {
					var elWidth = el.offsetWidth;
					var dist = itemWidth - elWidth;
					if (dist <= 0) { dist = 0; } // Text fits on screen, no scroll needed
					
					// Set speed in a reliable way:
					// Base velocity is 100 pixels per second (when speed parameter is 20).
					var velocity = 100 * (20 / speed);
					var calcDuration = dist / velocity;
					
					// If the distance is small, prevent it from bouncing back and forth too fast (jittering)
					// by forcing it to take at least 'speed' seconds.
					if (calcDuration < speed) { calcDuration = speed; }
					
					gsap.set($track, { x: dir === 'right' ? -dist : 0 });
					return gsap.to($track, {
						x: dir === 'right' ? 0 : -dist,
						duration: calcDuration,
						ease: 'power1.inOut',
						repeat: -1,
						yoyo: true
					});
				} else {
					gsap.set($track, { x: dir === 'right' ? -itemWidth : 0 });
					return gsap.to($track, {
						x: '+=' + (sign * itemWidth),
						duration: speed,
						ease: 'linear',
						repeat: -1
					});
				}
			}

			var tween = build();
			if (!tween) {
				setTimeout(function () { tween = build(); }, 300);
			}

			if ($(el).hasClass('pause-hover')) {
				$(el).on('mouseenter', function () { if (tween) { tween.timeScale(0); } });
				$(el).on('mouseleave', function () { if (tween) { tween.timeScale(1); } });
			}

			// Skew on scroll — tilt the strip based on scroll velocity
			if (el.getAttribute('data-skew') === '1' && window.ScrollTrigger) {
				var skewSetter = gsap.quickTo(el, 'skewX', { duration: 0.8, ease: 'power3' });
				var clamp      = gsap.utils.clamp(-15, 15);
				ScrollTrigger.create({
					onUpdate: function (self) {
						skewSetter( clamp( -self.getVelocity() / 300 ) );
					},
					onLeave:         function () { skewSetter(0); },
					onLeaveBack:     function () { skewSetter(0); }
				});
			}

			// Rotate on scroll — tilt the strip based on scroll velocity
			if (el.getAttribute('data-rotate') === '1' && window.ScrollTrigger) {
				var rotateSetter = gsap.quickTo(el, 'rotation', { duration: 0.8, ease: 'power3' });
				var rotateClamp  = gsap.utils.clamp(-10, 10);
				ScrollTrigger.create({
					onUpdate: function (self) {
						rotateSetter( rotateClamp( -self.getVelocity() / 300 ) );
					},
					onLeave:         function () { rotateSetter(0); },
					onLeaveBack:     function () { rotateSetter(0); }
				});
			}

			// Speed-Up on scroll & Reverse on scroll up combined logic
			var doReverse     = el.getAttribute('data-reverse') === '1';
			var doSpeedScroll = el.getAttribute('data-speed-scroll') === '1';

			if ((doReverse || doSpeedScroll) && window.ScrollTrigger) {
				var currentDir = 1;
				var speedClamp = gsap.utils.clamp(0, 5);
				ScrollTrigger.create({
					onUpdate: function (self) {
						var targetScale = 1;
						
						if (doReverse) {
							var newDir = self.direction === -1 ? -1 : 1;
							if (newDir !== currentDir) { currentDir = newDir; }
							targetScale = currentDir;
						}
						
						if (doSpeedScroll) {
							var velocityMod = Math.abs(self.getVelocity() / 500);
							velocityMod = speedClamp(velocityMod);
							targetScale = targetScale > 0 ? targetScale + velocityMod : targetScale - velocityMod;
						}

						if (tween) {
							var easeDur = doSpeedScroll ? 0.2 : 0.4;
							gsap.to(tween, { timeScale: targetScale, duration: easeDur, ease: 'power2.out', overwrite: true });
						}
					}
				});
			}
		});
	}

	// ------------------------------------------------------------------
	// 5. Mask Reveal
	// ------------------------------------------------------------------
	function initMaskReveal() {
		if (!window.ScrollTrigger) { return; }
		$('[data-thb-mask="true"]').each(function () {
			var el = this;
			if (el._thbMaskInit) { return; }
			el._thbMaskInit = true;

			var inner    = el.querySelector('.thb-mask-reveal-inner');
			var dir      = el.getAttribute('data-direction') || 'up';
			var duration = parseFloat(el.getAttribute('data-duration')) || 1.2;
			var ease     = el.getAttribute('data-ease')  || 'power3.out';
			var start    = el.getAttribute('data-start') || 'top 80%';

			var fromClip = {
				up:    'inset(100% 0 0 0)',
				down:  'inset(0 0 100% 0)',
				left:  'inset(0 100% 0 0)',
				right: 'inset(0 0 0 100%)'
			}[dir] || 'inset(100% 0 0 0)';

			gsap.set(el, { clipPath: fromClip, webkitClipPath: fromClip });
			gsap.set(inner, {
				y: dir === 'up' ? 60 : dir === 'down' ? -60 : 0,
				x: dir === 'left' ? 60 : dir === 'right' ? -60 : 0
			});

			var tl = gsap.timeline({
				scrollTrigger: { trigger: el, start: start, toggleActions: 'play none none none' }
			});
			tl.to(el,    { clipPath: 'inset(0 0 0 0)', webkitClipPath: 'inset(0 0 0 0)', duration: duration, ease: ease });
			tl.to(inner, { x: 0, y: 0, duration: duration, ease: ease }, 0);
		});
	}

	// ------------------------------------------------------------------
	// 6. Split Text Reveal
	// ------------------------------------------------------------------
	function initSplitReveal() {
		if (!window.ScrollTrigger || !window.SplitText) { return; }
		$('[data-thb-split="true"]').each(function () {
			var el = this;
			if (el._thbSplitInit) { return; }
			el._thbSplitInit = true;

			// Handle mobile disable parameter
			var mobDisable = el.getAttribute('data-mobile-disable') === 'yes';
			if (mobDisable && window.innerWidth < 768) { return; }

			// Handle custom text image mask
			var textImage = el.getAttribute('data-text-image');
			if (textImage) {
				el.style.setProperty('--thb-stencil-image', "url('" + textImage + "')");
			}

			var splitType = el.getAttribute('data-split-type') || 'chars';
			var effect    = el.getAttribute('data-effect')     || 'standard';
			var dir       = el.getAttribute('data-direction')  || 'up';
			var duration  = parseFloat(el.getAttribute('data-duration')) || 0.8;
			var stagger   = parseFloat(el.getAttribute('data-stagger'))  || 0.03;
			var ease      = el.getAttribute('data-ease')  || 'power3.out';
			var start     = el.getAttribute('data-start') || 'top 80%';
			var delay     = parseFloat(el.getAttribute('data-delay'))  || 0;
			var delaySec  = delay / 1000;

			// Find the first non-empty text element inside the wrapper.
			// WordPress wpautop injects a bare empty <p> before the real heading;
			// we must skip those or SplitText operates on nothing (0 chars).
			var _candidates = Array.prototype.slice.call(
				el.querySelectorAll('h1,h2,h3,h4,h5,h6,p,span,a')
			);
			var target = _candidates.find(function (node) {
				return node.textContent.trim() !== '';
			}) || el;

			var textColor = el.getAttribute('data-text-color');

			// ── Color application logic per effect ──────────────────────────────────
			// • gradient / liquid  → text must stay color:transparent so background-clip:text works.
			//                        DO NOT set target.style.color or the gradient disappears.
			// • stroke             → color must be set so -webkit-text-stroke: currentColor
			//                        resolves to the right value; fill goes transparent via CSS.
			// • everything else    → apply as inline style (beats any theme dark-column white override).
			var isStencilEffect = (effect === 'gradient' || effect === 'liquid');

			if (!isStencilEffect && textColor) {
				// Inline style has highest specificity — overrides .thb-dark-column h2 { color:#fff }
				target.style.color = textColor;
			}

			// For hinge-drop, set perspective inline to guarantee 3D effect
			if (effect === 'hinge-drop') {
				el.style.perspective = '1000px';
			}

			// For stroke mode: capture the real text color and store it as a CSS variable
			// BEFORE GSAP starts animating (GSAP touching opacity can affect currentColor timing).
			if (el.getAttribute('data-stroke') === 'yes') {
				// Prefer the explicitly picked color; fall back to what's computed on the element.
				var strokeColor = textColor || window.getComputedStyle(target).color;
				el.style.setProperty('--thb-stroke-color', strokeColor);
			}

			var split;
			try {
				// charsClass/wordsClass/linesClass must match the theme CSS selectors
				// (.char, .word, .line) for inline-block, will-change, stroke, and
				// hinge-drop 3D rules to apply. Without these, GSAP splits the text
				// but the elements receive no class and are invisible to CSS.
				split = new window.SplitText(target, {
					type: splitType,
					charsClass: 'char',
					wordsClass: 'word',
					linesClass: 'line'
				});
			} catch (e) { return; }


			var parts = splitType.indexOf('chars') !== -1 ? split.chars
				: splitType.indexOf('words') !== -1 ? split.words
				: split.lines;

			if (parts && parts.length) {
				$(parts).addClass('thb-split-part');
			}

			// ── WPBakery Frontend Editor: skip ScrollTrigger, show final state ──
			// Inside the editor iframe the viewport cannot scroll, so every
			// scroll-triggered animation would leave the text at opacity:0 forever.
			// Instead we immediately apply the final resting state so the widget
			// is readable while editing. The public frontend is unaffected.
			if (_isVCEditor) {
				gsap.set(target, { opacity: 1, visibility: 'visible', clearProps: 'transform' });
				gsap.set(parts,  {
					opacity: 1, x: 0, y: 0, scale: 1,
					rotation: 0, rotationX: 0,
					filter: 'none',
					visibility: 'visible',
					clearProps: 'clipPath'
				});
				var _stripWipe = el.querySelector('.thb-strip-wipe');
				if (_stripWipe) { _stripWipe.style.display = 'none'; }
				return; // skip all ScrollTrigger setup below
			}

			// Trigger requested animation effect
			if (effect === 'standard') {
				var from = { opacity: 0 };
				if (dir === 'up')    { from.y =  40; }
				if (dir === 'down')  { from.y = -40; }
				if (dir === 'left')  { from.x =  40; }
				if (dir === 'right') { from.x = -40; }

				gsap.from(parts, {
					opacity: 0,
					x: from.x || 0,
					y: from.y || 0,
					duration: duration,
					delay: delaySec,
					ease: ease,
					stagger: stagger,
					scrollTrigger: { trigger: el, start: start, toggleActions: 'play none none none' }
				});
			} else if (effect === 'blur-up') {
				gsap.from(parts, {
					opacity: 0,
					y: 40,
					filter: "blur(12px)",
					duration: duration,
					delay: delaySec,
					ease: ease,
					stagger: stagger,
					scrollTrigger: { trigger: el, start: start, toggleActions: 'play none none none' }
				});
			} else if (effect === 'twist') {
				gsap.from(parts, {
					opacity: 0,
					scale: 0.6,
					rotation: 20,
					y: 50,
					duration: duration,
					delay: delaySec,
					ease: 'back.out(1.7)',
					stagger: stagger,
					scrollTrigger: { trigger: el, start: start, toggleActions: 'play none none none' }
				});
			} else if (effect === 'hinge-drop') {
				gsap.from(parts, {
					opacity: 0,
					rotationX: -95,
					y: -30,
					transformOrigin: "top center",
					duration: duration + 0.3,
					delay: delaySec,
					ease: 'elastic.out(1, 0.6)',
					stagger: stagger,
					scrollTrigger: { trigger: el, start: start, toggleActions: 'play none none none' }
				});
			} else if (effect === 'strip-reveal') {
				var stripColor = el.getAttribute('data-strip-color') || '#ff3b30';
				var stripEl = document.createElement('div');
				stripEl.className = 'thb-strip-wipe';
				stripEl.style.backgroundColor = stripColor;
				el.appendChild(stripEl);

				// Hide chars before scroll trigger fires
				gsap.set(parts, { opacity: 0 });

				var tl = gsap.timeline({
					scrollTrigger: { trigger: el, start: start, toggleActions: 'play none none none' },
					onComplete: function() {
						// Guarantee text is visible after the full animation completes
						gsap.set(parts, { opacity: 1, clearProps: "opacity" });
					}
				});

				// Step 1: Strip wipes in from left → covers the text area
				tl.to(stripEl, {
					scaleX: 1,
					duration: duration / 2,
					delay: delaySec,
					ease: "power2.inOut"
				});

				// Step 2: While strip is fully covering, make all chars visible (they're behind the strip)
				tl.set(parts, { opacity: 1 });

				// Step 3: Strip wipes out to right → text underneath is revealed
				tl.to(stripEl, {
					scaleX: 0,
					transformOrigin: "right center",
					duration: duration / 2,
					ease: "power2.inOut"
				});

			} else if (effect === 'gradient' || effect === 'liquid') {
				// Stencil effects: the visual color comes entirely from CSS (background-clip:text).
				// GSAP only handles the entrance animation — opacity + gentle upward slide.
				// Do NOT animate 'color' here or the transparent fill will be overridden.
				gsap.from(parts, {
					opacity: 0,
					y: 30,
					duration: duration,
					delay: delaySec,
					ease: ease,
					stagger: stagger,
					scrollTrigger: { trigger: el, start: start, toggleActions: 'play none none none' }
				});

			} else {
				// Fallback for any future effect values: simple fade-in
				gsap.from(parts, {
					opacity: 0,
					duration: duration,
					delay: delaySec,
					ease: ease,
					stagger: stagger,
					scrollTrigger: { trigger: el, start: start, toggleActions: 'play none none none' }
				});
			}

		});

		// Custom cursor hovering actions for links with magnetic indicators
		$(document).on('mouseenter', '[data-thb-link-indicator="true"]', function () {
			var cursor = document.getElementById('thb-custom-cursor');
			if (!cursor) { return; }
			var ring = cursor.querySelector('.thb-cursor-ring');
			var bg = this.getAttribute('data-indicator-bg') || '#000000';
			var color = this.getAttribute('data-indicator-color') || '#ffffff';
			
			cursor.classList.add('is-hover-indicator');
			if (ring) {
				gsap.to(ring, { backgroundColor: bg, borderColor: bg, scale: 1.5, duration: 0.2 });
			}
		});
		$(document).on('mouseleave', '[data-thb-link-indicator="true"]', function () {
			var cursor = document.getElementById('thb-custom-cursor');
			if (!cursor) { return; }
			var ring = cursor.querySelector('.thb-cursor-ring');
			
			cursor.classList.remove('is-hover-indicator');
			if (ring) {
				gsap.to(ring, { backgroundColor: 'transparent', borderColor: '', scale: 1, duration: 0.2, clearProps: 'backgroundColor,borderColor,scale' });
			}
		});
	}

	// ------------------------------------------------------------------
	// 7. 3D Tilt
	// ------------------------------------------------------------------
	function initTilt() {
		$('[data-thb-tilt="true"]').each(function () {
			var el = this;
			if (el._thbTiltInit) { return; }
			el._thbTiltInit = true;

			var inner       = el.querySelector('.thb-tilt-inner') || el;
			var maxTilt     = parseFloat(el.getAttribute('data-max-tilt'))    || 15;
			var perspective = parseFloat(el.getAttribute('data-perspective')) || 1000;
			var scale       = parseFloat(el.getAttribute('data-scale'))       || 1;
			var $glare      = $(el).find('.thb-tilt-glare');

			el.style.perspective = perspective + 'px';

			function onMove(e) {
				var rect = el.getBoundingClientRect();
				var px = (e.clientX - rect.left) / rect.width;
				var py = (e.clientY - rect.top)  / rect.height;
				var rx = (0.5 - py) * (maxTilt * 2);
				var ry = (px - 0.5) * (maxTilt * 2);
				gsap.to(inner, { rotateX: rx, rotateY: ry, scale: scale, duration: 0.4, ease: 'power2.out' });
				if ($glare.length) {
					gsap.to($glare, {
						opacity: 0.4,
						backgroundPosition: (px * 100) + '% ' + (py * 100) + '%',
						duration: 0.4
					});
				}
			}
			function onLeave() {
				gsap.to(inner,  { rotateX: 0, rotateY: 0, scale: 1, duration: 0.6, ease: 'power2.out' });
				if ($glare.length) { gsap.to($glare, { opacity: 0, duration: 0.6 }); }
			}

			el.addEventListener('mousemove',  onMove);
			el.addEventListener('mouseleave', onLeave);
		});
	}

	// ------------------------------------------------------------------
	// 8. Scrub Animation
	// ------------------------------------------------------------------
	function initScrub() {
		if (!window.ScrollTrigger) { return; }
		$('[data-thb-scrub="true"]').each(function () {
			var el = this;
			if (el._thbScrubInit) { return; }
			el._thbScrubInit = true;

			var inner = el.querySelector('.thb-scrub-inner') || el;
			var prop  = el.getAttribute('data-prop')  || 'rotate';
			var from  = parseFloat(el.getAttribute('data-from'));
			var to    = parseFloat(el.getAttribute('data-to'));
			var start = el.getAttribute('data-start') || 'top 80%';
			var end   = el.getAttribute('data-end')   || 'bottom 20%';

			var fromVars = {}, toVars = {};
			if (prop === 'rotate')  { fromVars.rotation = from; toVars.rotation = to; }
			if (prop === 'scale')   { fromVars.scale    = from; toVars.scale    = to; }
			if (prop === 'x')       { fromVars.x        = from; toVars.x        = to; }
			if (prop === 'y')       { fromVars.y        = from; toVars.y        = to; }
			if (prop === 'opacity') { fromVars.opacity  = from; toVars.opacity  = to; }

			gsap.fromTo(inner, fromVars, $.extend({}, toVars, {
				ease: 'none',
				scrollTrigger: { trigger: el, start: start, end: end, scrub: true }
			}));
		});
	}

	// ------------------------------------------------------------------
	// 9. Counter Plus
	// ------------------------------------------------------------------
	function initCounterPlus() {
		if (!window.ScrollTrigger) { return; }
		$('[data-thb-counter-plus="true"]').each(function () {
			var el = this;
			if (el._thbCounterInit) { return; }
			el._thbCounterInit = true;

			var $val     = $(el).find('.thb-counter-plus-value');
			var target   = parseFloat(el.getAttribute('data-target')) || 0;
			var duration = parseFloat(el.getAttribute('data-duration')) || 2;
			var ease     = el.getAttribute('data-ease')  || 'power2.out';
			var start    = el.getAttribute('data-start') || 'top 80%';
			var sep      = el.getAttribute('data-separator') === '1';

			var obj = { v: 0 };
			gsap.to(obj, {
				v: target,
				duration: duration,
				ease: ease,
				onUpdate: function () {
					var n = Math.round(obj.v);
					$val.text(sep ? n.toLocaleString() : n);
				},
				scrollTrigger: { trigger: el, start: start, toggleActions: 'play none none none' }
			});
		});
	}

	// ------------------------------------------------------------------
	// Reading progress bar + custom cursor (theme-wide extras)
	// ------------------------------------------------------------------
	function initProgressBar() {
		var bar = document.getElementById('thb-reading-progress');
		if (!bar || !window.ScrollTrigger) { return; }
		gsap.to(bar, {
			scaleX: 1,
			ease: 'none',
			transformOrigin: '0 50%',
			scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: true }
		});
	}

	function initCustomCursor() {
		var cursor = document.getElementById('thb-custom-cursor');
		if (!cursor) { return; }
		var dot    = cursor.querySelector('.thb-cursor-dot');
		var ring   = cursor.querySelector('.thb-cursor-ring');
		var mouse  = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
		var ringPos = { x: mouse.x, y: mouse.y };

		document.addEventListener('mousemove', function (e) {
			mouse.x = e.clientX; mouse.y = e.clientY;
			if (dot) { gsap.set(dot, { x: mouse.x, y: mouse.y }); }
		});

		gsap.ticker.add(function () {
			ringPos.x += (mouse.x - ringPos.x) * 0.18;
			ringPos.y += (mouse.y - ringPos.y) * 0.18;
			if (ring) { gsap.set(ring, { x: ringPos.x, y: ringPos.y }); }
		});

		var hoverTargets = 'a, button, input[type=submit], .thb-tilt, [data-thb-counter-plus], .thb-marquee';
		$(document).on('mouseenter', hoverTargets, function () { cursor.classList.add('is-hover'); });
		$(document).on('mouseleave', hoverTargets, function () { cursor.classList.remove('is-hover'); });
	}

	// ------------------------------------------------------------------
	// Floater — entry animation + optional parallax drift
	// ------------------------------------------------------------------
	function initFloater() {
		// Skip pin/anim inside the WPBakery backend editor — layout there is sandboxed.
		var isEditor = !!(
			window.vc_iframe ||
			(document.body && document.body.classList.contains('vc_editor')) ||
			(document.body && document.body.classList.contains('wpb-vc-js-status') && window.vc_mode === 'admin_page')
		);

		$('.thb-floater-slot').each(function () {
			var slot = this;
			if (slot._thbSlotReparented) { return; }
			// Reparent the slot to its nearest row so the row is the guaranteed
			// offset parent. WPBakery columns are position:relative by default,
			// which otherwise traps inset:0 inside the column box.
			var row = slot.closest('.vc_row, .vc_row_inner, .row, .row-inner');
			if (row && !isEditor && slot.parentElement !== row) {
				row.appendChild(slot);
				// Force-guarantee row is the positioning context.
				if (getComputedStyle(row).position === 'static') {
					row.style.position = 'relative';
				}
				slot._thbSlotReparented = true;
			} else if (row) {
				if (getComputedStyle(row).position === 'static') {
					row.style.position = 'relative';
				}
				slot._thbSlotReparented = true;
			}
		});

		$('[data-thb-floater="true"]').each(function () {
			var el = this;
			if (el._thbFloaterInit) { return; }
			el._thbFloaterInit = true;

			var behavior = el.getAttribute('data-behavior') || 'pin';
			var anim     = el.getAttribute('data-anim') || 'none';
			var distance = parseFloat(el.getAttribute('data-anim-distance')) || 40;
			var duration = parseFloat(el.getAttribute('data-duration')) || 1;
			var ease     = el.getAttribute('data-ease') || 'power2.out';
			var start    = el.getAttribute('data-start') || 'top 85%';
			var doParallax = el.getAttribute('data-parallax') === '1';
			var pSpeed   = parseFloat(el.getAttribute('data-parallax-speed'));
			if (isNaN(pSpeed)) { pSpeed = 0.3; }

			var rotateMode = el.getAttribute('data-rotate') || 'none';
			var rSpeed   = parseFloat(el.getAttribute('data-rotate-speed'));
			if (isNaN(rSpeed)) { rSpeed = 5; }

			var bobMode     = el.getAttribute('data-bob') || 'none';
			var doMagnetic  = el.getAttribute('data-magnetic') === '1';
			var doMouseFollow = el.getAttribute('data-mouse-follow') === '1';
			var scaleAmount = parseFloat(el.getAttribute('data-scale'));
			var blurAmount  = el.getAttribute('data-blur') || '';
			var motionPath  = el.getAttribute('data-path') || 'none';
			var motionDir   = el.getAttribute('data-path-dir') || 'horizontal';
			var doHue       = el.getAttribute('data-hue') === '1';

			var inner = el.querySelector('.thb-floater-inner');
			var slot  = el.closest('.thb-floater-slot');
			var row   = slot ? slot.closest('.vc_row, .vc_row_inner, .row, .row-inner') : null;
			if (!row) { row = slot && slot.parentElement ? slot.parentElement : el.parentElement; }

			// Pin mode — pin the floater while its parent row is in view.
			// pinType:'transform' survives ancestors that have their own transform.
			if (behavior === 'pin' && row && window.ScrollTrigger && !isEditor) {
				window.ScrollTrigger.create({
					trigger: row,
					start: 'top top',
					end: 'bottom bottom',
					pin: el,
					pinSpacing: false,
					pinType: 'transform',
					anticipatePin: 1
				});
			}

			if (anim !== 'none' && window.ScrollTrigger && !isEditor) {
				var fromVars = {};
				switch (anim) {
					case 'fade':       fromVars = { opacity: 0 }; break;
					case 'fade-up':    fromVars = { opacity: 0, y:  distance }; break;
					case 'fade-down':  fromVars = { opacity: 0, y: -distance }; break;
					case 'fade-left':  fromVars = { opacity: 0, x:  distance }; break;
					case 'fade-right': fromVars = { opacity: 0, x: -distance }; break;
					case 'zoom-in':    fromVars = { opacity: 0, scale: 0.8 }; break;
					case 'zoom-out':   fromVars = { opacity: 0, scale: 1.2 }; break;
					case 'rotate-in':  fromVars = { opacity: 0, rotation: -15, scale: 0.9 }; break;
				}
				// Apply entry animation to the inner wrapper so it doesn't
				// conflict with the pin transform GSAP puts on the outer .thb-floater.
				var animTarget = inner || el;
				gsap.set(animTarget, fromVars);
				el.classList.add('_thb-ready');
				gsap.to(animTarget, {
					opacity: 1, x: 0, y: 0, scale: 1, rotation: 0,
					duration: duration,
					ease: ease,
					scrollTrigger: { trigger: el, start: start, toggleActions: 'play none none none' }
				});
			} else {
				el.classList.add('_thb-ready');
			}

			// Parallax, Scale, and Blur — drives .thb-floater-inner transform
			if ((doParallax || !isNaN(scaleAmount) || blurAmount !== '' || doHue) && window.ScrollTrigger && !isEditor && inner) {
				var pTrigger = row || el.parentElement;
				var scrubProps = {
					ease: 'none',
					scrollTrigger: {
						trigger: pTrigger,
						start: 'top bottom',
						end: 'bottom top',
						scrub: true,
						invalidateOnRefresh: true
					}
				};
				if (doParallax && motionPath === 'none') {
					scrubProps.y = function () { return (pTrigger ? pTrigger.offsetHeight : 100) * pSpeed; };
				}
				if (!isNaN(scaleAmount)) {
					scrubProps.scale = scaleAmount;
				}
				if (blurAmount !== '' || doHue) {
					var filters = [];
					if (blurAmount !== '') { filters.push('blur(' + blurAmount + ')'); }
					if (doHue) { filters.push('hue-rotate(360deg)'); }
					scrubProps.filter = filters.join(' ');
				}
				gsap.to(inner, scrubProps);
			}

			// Motion Path
			if (motionPath !== 'none' && window.ScrollTrigger && window.MotionPathPlugin && !isEditor && inner && row) {
				var pTriggerPath = row || el.parentElement;
				
				// Generate dynamic path string scaled to the row's dimensions.
				// Starting at 0,0 prevents the element from jumping to an absolute path coordinate.
				var w = row.offsetWidth || window.innerWidth || 1000;
				var h = row.offsetHeight || 1000;
				var d = '';
				
				switch(motionPath) {
					case 'scurve-soft':
						d = motionDir === 'vertical' 
							? 'M 0,0 C ' + (w * 0.2) + ',' + (h * 0.33) + ' ' + (-w * 0.2) + ',' + (h * 0.66) + ' 0,' + h
							: 'M 0,0 C ' + (w * 0.33) + ',' + (h * 0.2) + ' ' + (w * 0.66) + ',' + (-h * 0.2) + ' ' + w + ',0';
						break;
					case 'scurve-deep':
						d = motionDir === 'vertical'
							? 'M 0,0 C ' + (w * 0.5) + ',' + (h * 0.33) + ' ' + (-w * 0.5) + ',' + (h * 0.66) + ' 0,' + h
							: 'M 0,0 C ' + (w * 0.33) + ',' + (h * 0.5) + ' ' + (w * 0.66) + ',' + (-h * 0.5) + ' ' + w + ',0';
						break;
					case 'arc': 
					case 'arc-left':
						d = motionDir === 'vertical'
							? 'M 0,0 Q ' + (-w * 0.5) + ',' + (h * 0.5) + ' 0,' + h
							: 'M 0,0 Q ' + (w * 0.5) + ',' + (-h * 0.5) + ' ' + w + ',0';
						break;
					case 'arc-inv': 
					case 'arc-right':
						d = motionDir === 'vertical'
							? 'M 0,0 Q ' + (w * 0.5) + ',' + (h * 0.5) + ' 0,' + h
							: 'M 0,0 Q ' + (w * 0.5) + ',' + (h * 0.5) + ' ' + w + ',0';
						break;
					case 'wave':
						d = motionDir === 'vertical'
							? 'M 0,0 Q ' + (w * 0.3) + ',' + (h * 0.16) + ' 0,' + (h * 0.33) + ' T 0,' + (h * 0.66) + ' T 0,' + h
							: 'M 0,0 C ' + (w * 0.16) + ',' + (h * 0.3) + ' ' + (w * 0.33) + ',' + (h * 0.3) + ' ' + (w * 0.5) + ',0 C ' + (w * 0.66) + ',' + (-h * 0.3) + ' ' + (w * 0.83) + ',' + (-h * 0.3) + ' ' + w + ',0';
						break;
					case 'loop':
						d = motionDir === 'vertical'
							? 'M 0,0 C ' + (w * 0.3) + ',' + (h * 0.3) + ' ' + (w * 0.3) + ',' + (h * 0.7) + ' 0,' + (h * 0.5) + ' C ' + (-w * 0.3) + ',' + (h * 0.3) + ' ' + (-w * 0.3) + ',' + (h * 0.7) + ' 0,' + h
							: 'M 0,0 C ' + (w * 0.3) + ',' + (-h * 0.4) + ' ' + (w * 0.3) + ',' + (h * 0.4) + ' ' + (w * 0.5) + ',0 C ' + (w * 0.7) + ',' + (-h * 0.4) + ' ' + (w * 0.7) + ',' + (h * 0.4) + ' ' + w + ',0';
						break;
					case 'diagonal-pos':
					case 'diagonal-lr':
						d = motionDir === 'vertical'
							? 'M 0,0 L ' + (w * 0.5) + ',' + h
							: 'M 0,0 L ' + w + ',' + (h * 0.5);
						break;
					case 'diagonal-neg':
					case 'diagonal-rl':
						d = motionDir === 'vertical'
							? 'M 0,0 L ' + (-w * 0.5) + ',' + h
							: 'M 0,0 L ' + (-w) + ',' + (h * 0.5);
						break;
					case 'zigzag':
						d = motionDir === 'vertical'
							? 'M 0,0 L ' + (w * 0.3) + ',' + (h * 0.33) + ' L ' + (-w * 0.3) + ',' + (h * 0.66) + ' L 0,' + h
							: 'M 0,0 L ' + (w * 0.33) + ',' + (h * 0.3) + ' L ' + (w * 0.66) + ',' + (-h * 0.3) + ' L ' + w + ',0';
						break;
				}
				
				gsap.to(inner, {
					scrollTrigger: {
						trigger: pTriggerPath,
						start: 'top bottom',
						end: 'bottom top',
						scrub: 1
					},
					motionPath: {
						path: d
					},
					ease: 'none'
				});
			}

			// Floating Bob
			if (bobMode === 'yes' && !isEditor && inner) {
				gsap.to(inner, {
					yPercent: 15,
					duration: 2,
					ease: 'sine.inOut',
					yoyo: true,
					repeat: -1
				});
			}

			// Magnetic Hover
			if (doMagnetic && !isEditor && inner) {
				el.addEventListener('mousemove', function(e) {
					var rect = el.getBoundingClientRect();
					var x = e.clientX - (rect.left + rect.width / 2);
					var y = e.clientY - (rect.top + rect.height / 2);
					gsap.to(inner, { x: x * 0.4, y: y * 0.4, duration: 0.3, ease: 'power2.out' });
				});
				el.addEventListener('mouseleave', function() {
					gsap.to(inner, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.3)' });
				});
			}

			// Mouse Follower
			if (doMouseFollow && !isEditor && inner && row) {
				// Reset positioning so it aligns relative to row top-left
				slot.style.alignItems = 'flex-start';
				slot.style.justifyContent = 'flex-start';
				el.style.margin = '0';
				el.style.pointerEvents = 'none'; // let row catch all events
				
				row.addEventListener('mousemove', function(e) {
					var rowRect = row.getBoundingClientRect();
					gsap.to(inner, { 
						x: e.clientX - rowRect.left - (inner.offsetWidth / 2), 
						y: e.clientY - rowRect.top - (inner.offsetHeight / 2), 
						duration: 0.4, 
						ease: 'power2.out' 
					});
				});
			}

			// Continuous or Hover Rotation
			if (rotateMode === 'always' && !isEditor && inner) {
				gsap.to(inner, {
					rotation: "+=360",
					duration: rSpeed,
					ease: 'none',
					repeat: -1
				});
			} else if (rotateMode === 'hover' && !isEditor && inner) {
				var hoverTween = gsap.to(inner, {
					rotation: 360,
					duration: rSpeed,
					ease: 'power2.out',
					paused: true
				});
				el.addEventListener('mouseenter', function() { hoverTween.play(); });
				el.addEventListener('mouseleave', function() { hoverTween.reverse(); });
			}
		});
	}

	// ------------------------------------------------------------------
	// 10. Color Changing Sections
	// ------------------------------------------------------------------
	function initColorChangeSections() {
		if (!window.ScrollTrigger) { return; }
		
		// Target only the color-changing rows themselves for a fully localized section-specific transition!
		var $rows = $('.thb-color-change, [data-thb-color-change="true"]');
		if (!$rows.length) { return; }

		$rows.each(function() {
			var row = this;
			
			// 1. Capture the target background color from custom data-attribute or computed style
			var targetColor = row.getAttribute('data-row-bg-color') || $(row).css('background-color');
			
			// Fallback if computed style is transparent
			if (!targetColor || targetColor === 'transparent' || targetColor.indexOf('rgba(0, 0, 0, 0)') !== -1) {
				var classes = row.className.split(' ');
				for (var i = 0; i < classes.length; i++) {
					if (classes[i].indexOf('thb-color-change-') === 0) {
						var colorVal = classes[i].replace('thb-color-change-', '');
						if (colorVal.indexOf('hex-') === 0) {
							targetColor = '#' + colorVal.replace('hex-', '');
						} else {
							targetColor = colorVal;
						}
						break;
					}
				}
			}

			if (!targetColor || targetColor === 'transparent' || targetColor.indexOf('rgba(0, 0, 0, 0)') !== -1) {
				targetColor = '#ffffff'; // safe fallback
			}

			// 2. Resolve the starting/exit background color
			var exitColor = row.getAttribute('data-row-bg-exit') || 'transparent';

			// 3. IMMEDIATELY force the row's background to its off-state (exitColor) on page load
			// so that it starts transparent/exitColor and is ready to animate on scroll!
			row.style.setProperty('background-color', exitColor, 'important');
			row.style.setProperty('background-image', 'none', 'important');
			$(row).find('.thb-row-overlay').css('display', 'none');

			// Transition the row itself! This guarantees the color change is strictly localized
			// and never leaks or affects any other sections on the page.
			function transitionRowColor(color) {
				var tempObj = { color: row.style.getPropertyValue('background-color') || exitColor };
				window.gsap.to(tempObj, {
					color: color,
					duration: 1.2,
					ease: "power2.out",
					overwrite: "auto",
					onUpdate: function() {
						row.style.setProperty('background-color', tempObj.color, 'important');
					}
				});
			}

			window.ScrollTrigger.create({
				trigger: row,
				start: "top 50%",
				end: "bottom 50%",
				onEnter: function() {
					transitionRowColor(targetColor);
				},
				onEnterBack: function() {
					transitionRowColor(targetColor);
				},
				onLeave: function() {
					transitionRowColor(exitColor);
				},
				onLeaveBack: function() {
					transitionRowColor(exitColor);
				}
			});
		});
	}

	// ------------------------------------------------------------------
	// 11. Sticky Columns & Rows Helper (Inspired by Salient Sticky Content Selection)
	// ------------------------------------------------------------------
	function initStickyColumns() {
		var $stickyCols = $('.thb-sticky-column');
		var $stickyRows = $('.thb-sticky-row');
		
		if (!$stickyCols.length && !$stickyRows.length) { return; }

		// Process columns
		$stickyCols.each(function() {
			var $col = $(this);
			var $row = $col.closest('.vc_row, .row');
			if ($row.length) {
				$row.addClass('thb-has-sticky-column');
				// Support nested rows if they exist
				$row.parents('.vc_row, .row').addClass('thb-has-sticky-column');
			}
		});

		// Process rows stuck detection & pinning via ScrollTrigger for ultimate smoothness and end boundaries!
		if (window.ScrollTrigger && $stickyRows.length) {
			$stickyRows.each(function() {
				var $row = $(this);
				var adminOffset = $('body').hasClass('admin-bar') ? 132 : 100;
				
				// Automatically treat the very next non-sticky sibling row as the end boundary!
				var $boundary = $row.nextAll('.vc_row, .row').not('.thb-sticky-row').first();
				
				var triggerConfig = {
					trigger: $row,
					start: "top top+=" + adminOffset + "px",
					pin: true,
					pinSpacing: false, // Avoid layout shifting or empty gaps
					onToggle: function(self) {
						if (self.isActive) {
							$row.addClass('is-stuck');
						} else {
							$row.removeClass('is-stuck');
						}
					}
				};

				if ($boundary.length) {
					// Release row when the boundary row reaches the bottom of the sticky row
					triggerConfig.endTrigger = $boundary;
					triggerConfig.end = "top top+=" + (adminOffset + $row.outerHeight()) + "px";
				} else {
					// Fallback: Release row when the main wrapper content ends
					var $mainContent = $('[role="main"], #wrapper, body');
					triggerConfig.endTrigger = $mainContent.first();
					triggerConfig.end = "bottom top+=" + (adminOffset + $row.outerHeight()) + "px";
				}

				window.ScrollTrigger.create(triggerConfig);
			});
		}

		// Add page-level active class to body and wrapper elements to untrap overflow constraints
		$('html, body, #wrapper, [role="main"]').addClass('thb-has-sticky-column-active');

		// Auto-refresh ScrollTrigger just in case sizes changed
		if (window.ScrollTrigger) {
			window.ScrollTrigger.refresh();
		}
	}

	// ------------------------------------------------------------------
	// Exit Animations
	// ------------------------------------------------------------------
	function initExitAnimations() {
		if (!window.ScrollTrigger) { return; }
		$('[class*="thb-exit-"]').each(function () {
			var el = this;
			if (el._thbExitInit) { return; }
			el._thbExitInit = true;

			// Find exact animation type class
			var typeClass = Array.prototype.slice.call(el.classList).find(function(c) {
				return c.indexOf('thb-exit-') === 0;
			});
			if (!typeClass) return;
			var type = typeClass.replace('thb-exit-', '');

			// Gather items (array of 1 if single image, or array of all columns if gallery)
			var items = el.classList.contains('wpb_gallery') 
						? Array.prototype.slice.call(el.querySelectorAll('.columns'))
						: [el];

			items.forEach(function(item, i) {
				var inner = item.querySelector('.thb-exit-wrapper, .thb-image-inner, .vc_single_image-wrapper, .cascading_inner') || item;
				var toV = { ease: 'power2.in' };
				var scrubVal = 0.5;
				
				// Use alternating direction if gallery, random if single image
				var dir = (items.length > 1) ? (i % 2 === 0 ? -1 : 1) : (Math.random() > 0.5 ? 1 : -1);

				if (type === 'fade_out') { toV.opacity = 0; }
				else if (type === 'sweep_up') { toV.y = -80; toV.opacity = 0; toV.ease = 'expo.in'; }
				else if (type === 'scatter') { toV.x = 90 * dir; toV.y = (items.length > 1 && i < 1) ? -60 : 50; toV.opacity = 0; toV.ease = 'power3.in'; }
				else if (type === 'scale_out') { toV.scale = 0.75; toV.opacity = 0; }
				else if (type === 'depth_drift_crop') {
					toV.clipPath = 'inset(45% 0% 0% 0%)';
					toV.x = 65 * dir;
					toV.scale = 0.86;
					toV.opacity = 0;
					toV.ease = 'power2.inOut';
					scrubVal = 0.6;
				}
				else if (type === 'velocity_depth') {
					var ySpeeds = [-90, -140, -180];
					toV.y = items.length > 1 ? ySpeeds[i % ySpeeds.length] : -140;
					toV.rotation = 6 * dir;
					toV.scale = 0.8;
					toV.opacity = 0;
					toV.ease = 'power3.in';
					scrubVal = 0.8;
				}

				gsap.timeline({
					scrollTrigger: {
						trigger: item,
						start: 'top 55%',
						end: 'top -10%',
						scrub: scrubVal,
					}
				}).to(inner, toV);
			});
		});
	}
	// ------------------------------------------------------------------
	// Scroll Animations
	// ------------------------------------------------------------------
	function initScrollAnimations() {
		if (!window.ScrollTrigger) { return; }
		$('[class*="thb-scroll-"]').each(function () {
			var el = this;
			if (el._thbScrollInit) { return; }
			el._thbScrollInit = true;

			var typeClass = Array.prototype.slice.call(el.classList).find(function(c) {
				return c.indexOf('thb-scroll-') === 0;
			});
			if (!typeClass) return;
			var type = typeClass.replace('thb-scroll-', '');

			// Gather items (array of 1 if single image, or array of all columns if gallery)
			var items = el.classList.contains('wpb_gallery') 
						? Array.prototype.slice.call(el.querySelectorAll('.columns'))
						: [el];

			items.forEach(function(item, i) {
				var inner = item.querySelector('.thb-scroll-wrapper, .thb-image-inner, .vc_single_image-wrapper, .cascading_inner') || item;
				var img = inner.querySelector('img');
				if (!img) return;

				var st = {
					trigger: item,
					start: 'top bottom',
					end: 'bottom top',
					scrub: 0.8
				};

				if (type === 'reveal_curtain') {
					// Inject curtain panel
					var curtain = document.createElement('div');
					curtain.className = 'thb-curtain-panel';
					curtain.style.position = 'absolute';
					curtain.style.top = '0';
					curtain.style.left = '0';
					curtain.style.width = '100%';
					curtain.style.height = '100%';
					curtain.style.backgroundColor = '#1a1a1a';
					curtain.style.zIndex = '2';
					curtain.style.transformOrigin = 'right center';
					inner.style.position = 'relative'; // Ensure positioning context
					inner.style.overflow = 'hidden';
					inner.appendChild(curtain);

					gsap.set(img, { yPercent: -5 });
					
					st.start = 'top 75%';
					st.end = 'bottom 25%';
					st.scrub = 1;

					gsap.timeline({ scrollTrigger: st })
						.to(curtain, { scaleX: 0, ease: 'power1.inOut' }, 0)
						.to(img, { yPercent: 5, ease: 'none' }, 0);
				} else {
					// Parallax, Tilt, Rise types
					gsap.set(img, { height: '120%', width: '100%', objectFit: 'cover', transformOrigin: '50% 50%' });
					inner.style.overflow = 'hidden';
					
					var toProps = { ease: 'none', scrollTrigger: st };

					if (type === 'depth_layers') {
						gsap.set(img, { yPercent: 0 });
						toProps.yPercent = -14;
					} else if (type === 'counter_vertical') {
						gsap.set(img, { yPercent: -14 });
						toProps.yPercent = 0;
					} else if (type === 'drift_sides') {
						var dir = (items.length > 1) ? (i % 2 === 0 ? -1 : 1) : (Math.random() > 0.5 ? 1 : -1);
						gsap.set(img, { xPercent: 12 * dir });
						toProps.xPercent = -12 * dir;
					} else if (type === 'tilt_rotate') {
						var rotDir = (items.length > 1) ? (i % 2 === 0 ? -1 : 1) : (Math.random() > 0.5 ? 1 : -1);
						gsap.set(img, { rotation: 7 * rotDir, yPercent: 0 });
						toProps.rotation = -7 * rotDir;
						toProps.yPercent = -8;
					} else if (type === 'staggered_rise') {
						// Rise from different depths depending on column index
						var startY = [40, 80, 120];
						gsap.set(img, { yPercent: items.length > 1 ? startY[i % startY.length] : 80 });
						toProps.yPercent = 0;
						st.start = 'top 85%';
						st.end = 'top 15%'; // End sooner so it settles
						toProps.ease = 'power2.out';
					}

					gsap.to(img, toProps);
				}
			});
		});
	}

	// ------------------------------------------------------------------
	// Hover Animations
	// ------------------------------------------------------------------
	function initHoverAnimations() {
		$('[class*="thb-hover-"]').each(function () {
			var el = this;
			if (el._thbHoverInit) { return; }
			el._thbHoverInit = true;

			var typeClass = Array.prototype.slice.call(el.classList).find(function(c) {
				return c.indexOf('thb-hover-') === 0;
			});
			if (!typeClass) return;
			var type = typeClass.replace('thb-hover-', '');

			var items = el.classList.contains('wpb_gallery') 
						? Array.prototype.slice.call(el.querySelectorAll('.columns'))
						: [el];
			
			if (type === 'magnetic_tilt') {
				gsap.set(el, { transformPerspective: 1200, transformStyle: 'preserve-3d' });
				var qX = gsap.quickTo(el, 'rotationX', { duration: 0.55, ease: 'power3.out' });
				var qY = gsap.quickTo(el, 'rotationY', { duration: 0.55, ease: 'power3.out' });
				
				el.addEventListener('mousemove', function (e) {
					var r = el.getBoundingClientRect();
					var xn = (e.clientX - r.left) / r.width * 2 - 1;
					var yn = (e.clientY - r.top) / r.height * 2 - 1;
					qY(xn * 14); 
					qX(-yn * 10);
				});
				el.addEventListener('mouseleave', function () {
					gsap.to(el, { rotationX: 0, rotationY: 0, duration: 0.8, ease: 'power3.out' });
				});

			} else if (type === 'fan_spread') {
				var cnt = items.length;
				el.addEventListener('mouseenter', function () {
					items.forEach(function(item, i) {
						var inner = item.querySelector('.thb-hover-wrapper, .thb-image-inner, .vc_single_image-wrapper, .cascading_inner') || item;
						gsap.to(inner, { x: (i % 2 === 0 ? -35 : 35) * (0.3 + i * 0.5), rotation: (i - (cnt - 1) / 2) * 15, scale: 1.04, duration: 0.4, ease: 'expo.out', overwrite: 'auto' });
					});
				});
				el.addEventListener('mouseleave', function () {
					items.forEach(function(item) {
						var inner = item.querySelector('.thb-hover-wrapper, .thb-image-inner, .vc_single_image-wrapper, .cascading_inner') || item;
						gsap.to(inner, { x: 0, rotation: 0, scale: 1, duration: 0.5, ease: 'expo.out', overwrite: 'auto' });
					});
				});

			} else {
				// Interactions that apply individually to each item
				items.forEach(function(item, i) {
					var inner = item.querySelector('.thb-hover-wrapper, .thb-image-inner, .vc_single_image-wrapper, .cascading_inner') || item;

					if (type === 'lift_depth') {
						item.addEventListener('mouseenter', function () {
							gsap.to(inner, { y: -16, scale: 1.04, duration: 0.35, ease: 'expo.out', overwrite: 'auto' });
						});
						item.addEventListener('mouseleave', function () {
							gsap.to(inner, { y: 0, scale: 1, duration: 0.5, ease: 'expo.out', overwrite: 'auto' });
						});

					} else if (type === 'spotlight') {
						item.addEventListener('mouseenter', function () {
							items.forEach(function(f) {
								var fInner = f.querySelector('.thb-image-inner, .vc_single_image-wrapper, .cascading_inner') || f;
								gsap.to(fInner, { opacity: f === item ? 1 : 0.25, scale: f === item ? 1.04 : 0.95, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
							});
						});
						item.addEventListener('mouseleave', function () {
							items.forEach(function(f) {
								var fInner = f.querySelector('.thb-image-inner, .vc_single_image-wrapper, .cascading_inner') || f;
								gsap.to(fInner, { opacity: 1, scale: 1, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
							});
						});

					} else if (type === 'ambient_float') {
						var dist = 10 + Math.random() * 8;
						var dur = 2.5 + Math.random() * 1.5;
						var del = Math.random() * 0.5;
						gsap.to(inner, { y: -dist, rotation: i % 2 === 0 ? 0.8 : -0.8, duration: dur, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: del });
					}
				});
			}
		});
	}

	// ------------------------------------------------------------------
	// Granular Typography Reveals (vc_custom_heading & vc_column_text)
	// ------------------------------------------------------------------
	function getSplitTarget(el) {
		var wrapper = el.querySelector('.wpb_wrapper');
		return wrapper ? wrapper : el;
	}

	function splitIntoWords(el) {
		var target = getSplitTarget(el);
		var blocks = target.querySelectorAll('p, h1, h2, h3, h4, h5, h6');
		var elements = blocks.length > 0 ? Array.from(blocks) : [target];
		
		elements.forEach(function(p) {
			var text = p.innerText.trim();
			if (!text) return;
			var words = text.split(/\s+/);
			p.innerHTML = words.map(function(w){
				return '<span class="word-span"><span class="word-inner" style="display:inline-block; will-change: transform, opacity;">' + w + '</span></span>';
			}).join(' ');
		});
	}

	function splitIntoChars(el) {
		var target = getSplitTarget(el);
		var blocks = target.querySelectorAll('p, h1, h2, h3, h4, h5, h6');
		var elements = blocks.length > 0 ? Array.from(blocks) : [target];
		
		elements.forEach(function(p) {
			var text = p.innerText.trim();
			if (!text) return;
			p.innerHTML = text.split('').map(function(c){
				if (c === ' ') return '&nbsp;';
				if (c === '\n') return '<br>';
				return '<span class="char-span" style="display:inline-block; will-change: transform, opacity;">' + c + '</span>';
			}).join('');
		});
	}

	function initTypographyReveals() {
		if (!window.ScrollTrigger) { return; }

		// Line Mask Reveal (Headings Only)
		$('.vc_custom_heading.thb-reveal-line').each(function() {
			if (this._thbAnimInit) return;
			this._thbAnimInit = true;
			if (window.SplitText) {
				var target = getSplitTarget(this);
				var split = new window.SplitText(target, { type: 'lines', linesClass: 'line-inner' });
				$(split.lines).wrap('<span class="line-wrap" style="overflow:hidden; display:block;"></span>');
				
				if (_isVCEditor) {
					gsap.set(split.lines, { opacity: 1, visibility: 'visible', y: 0 });
					return;
				}

				gsap.fromTo(split.lines, 
					{ y: '115%', opacity: 0 }, 
					{ y: '0%', opacity: 1, duration: 1.0, ease: 'expo.out', stagger: 0.12, 
					  scrollTrigger: { trigger: this, start: 'top 85%' } }
				);
			}
		});

		// Word-by-Word Stagger
		$('.vc_custom_heading.thb-reveal-word, .wpb_text_column.thb-reveal-word').each(function() {
			if (this._thbAnimInit) return;
			this._thbAnimInit = true;
			splitIntoWords(this);
			
			var target = getSplitTarget(this);
			var words = target.querySelectorAll('.word-inner');
			if (_isVCEditor) {
				gsap.set(words, { opacity: 1, y: 0, rotationX: 0 });
				return;
			}
			gsap.fromTo(words, 
				{ opacity: 0, y: '50%', rotationX: -45 }, 
				{ opacity: 1, y: '0%', rotationX: 0, duration: 0.8, ease: 'power2.out', stagger: 0.04, 
				  scrollTrigger: { trigger: this, start: 'top 85%' } }
			);
		});

		// Character Wave Reveal
		$('.vc_custom_heading.thb-reveal-char, .wpb_text_column.thb-reveal-char').each(function() {
			if (this._thbAnimInit) return;
			this._thbAnimInit = true;
			splitIntoChars(this);
			
			var target = getSplitTarget(this);
			var chars = target.querySelectorAll('.char-span');
			if (_isVCEditor) {
				gsap.set(chars, { opacity: 1, y: 0 });
				return;
			}
			gsap.fromTo(chars, 
				{ opacity: 0, y: '40%' }, 
				{ opacity: 1, y: '0%', duration: 0.6, ease: 'back.out(1.7)', stagger: 0.02, 
				  scrollTrigger: { trigger: this, start: 'top 85%' } }
			);
		});

		// Letter Blur & Tracking
		$('.vc_custom_heading.thb-reveal-blur, .wpb_text_column.thb-reveal-blur').each(function() {
			if (this._thbAnimInit) return;
			this._thbAnimInit = true;
			splitIntoChars(this);
			
			var target = getSplitTarget(this);
			var chars = target.querySelectorAll('.char-span');
			if (_isVCEditor) {
				gsap.set(chars, { opacity: 1, filter: 'blur(0px)', scale: 1 });
				return;
			}
			gsap.fromTo(chars, 
				{ opacity: 0, filter: 'blur(10px)', scale: 1.2 }, 
				{ opacity: 1, filter: 'blur(0px)', scale: 1, duration: 1.0, ease: 'power3.out', stagger: 0.03, 
				  scrollTrigger: { trigger: this, start: 'top 85%' } }
			);
		});
	}

	function initScrollDynamics() {
		if (!window.ScrollTrigger) { return; }

		// 1. Scroll -> Horizontal Glide
		$('.vc_custom_heading.thb-scroll-move').each(function() {
			if (this._thbScrollAnimInit) return;
			this._thbScrollAnimInit = true;
			
			if (_isVCEditor) {
				gsap.set(this, { xPercent: 0 });
				return;
			}

			gsap.to(this, {
				xPercent: -30,
				ease: 'none',
				scrollTrigger: {
					trigger: this,
					start: 'top bottom',
					end: 'bottom top',
					scrub: 0.7
				}
			});
		});

		// 2. Scroll -> Scale & Recede
		$('.vc_custom_heading.thb-scroll-scale').each(function() {
			if (this._thbScrollAnimInit) return;
			this._thbScrollAnimInit = true;
			
			if (_isVCEditor) {
				gsap.set(this, { scale: 1, opacity: 1 });
				return;
			}

			gsap.fromTo(this, 
				{ scale: 0.75, opacity: 0.4 }, 
				{
					scale: 1.3, opacity: 1, ease: 'none',
					scrollTrigger: {
						trigger: this,
						start: 'top 85%',
						end: 'top 30%',
						scrub: 0.8
					}
				}
			);
		});

		// 3. Scroll -> Word Illumination
		$('.vc_custom_heading.thb-scroll-words, .wpb_text_column.thb-scroll-words').each(function() {
			if (this._thbScrollAnimInit) return;
			this._thbScrollAnimInit = true;
			splitIntoWords(this);
			
			var target = getSplitTarget(this);
			var words = target.querySelectorAll('.word-inner');
			
			if (_isVCEditor) {
				gsap.set(words, { opacity: 1 });
				return;
			}

			var baseOpacity = 0.18;
			if (this.classList.contains('thb-opacity-25')) { baseOpacity = 0.25; }
			else if (this.classList.contains('thb-opacity-40')) { baseOpacity = 0.40; }
			else if (this.classList.contains('thb-opacity-60')) { baseOpacity = 0.60; }

			gsap.set(words, { opacity: baseOpacity });
			gsap.to(words, {
				opacity: 1,
				stagger: 0.08,
				ease: 'none',
				scrollTrigger: {
					trigger: this,
					start: 'top 75%',
					end: 'bottom 45%',
					scrub: 0.6
				}
			});
		});
	}

	function initKineticMarquees() {
		if (!window.ScrollTrigger) { return; }

		$('.vc_custom_heading.thb-kinetic-ticker, .vc_custom_heading.thb-kinetic-velocity').each(function() {
			if (this._thbKineticInit) return;
			this._thbKineticInit = true;

			var el = this;
			var isVelocity = el.classList.contains('thb-kinetic-velocity');
			
			if (_isVCEditor) { return; }

			var text = el.innerText.trim();
			el.innerHTML = '';
			el.style.overflow = 'hidden';
			el.style.whiteSpace = 'nowrap';
			
			var track = document.createElement('div');
			track.className = 'thb-kinetic-track';
			track.style.display = 'inline-flex';
			track.style.width = 'max-content';
			
			var markup = '';
			for (var i = 0; i < 8; i++) {
				markup += '<span class="thb-kinetic-item" style="padding-right: 40px; display: inline-block;">' + text + '</span>';
			}
			track.innerHTML = markup;
			el.appendChild(track);

			var loop = gsap.to(track, {
				xPercent: -50,
				duration: 15,
				ease: 'none',
				repeat: -1
			});

			if (isVelocity) {
				ScrollTrigger.create({
					onUpdate: function(self) {
						var v = Math.abs(self.getVelocity() / 300);
						var targetScale = Math.min(Math.max(v, 1), 6);
						gsap.to(loop, { timeScale: targetScale, duration: 0.2, overwrite: 'auto' });
					}
				});
			} else {
				el.addEventListener('mouseenter', function(){ gsap.to(loop, { timeScale: 0.3, duration: 0.4 }); });
				el.addEventListener('mouseleave', function(){ gsap.to(loop, { timeScale: 1, duration: 0.4 }); });
			}
		});
	}

	function initInteractiveHovers() {
		// Magnetic Text
		$('.vc_custom_heading.thb-interactive-magnetic').each(function() {
			if (this._thbInteractiveInit) return;
			this._thbInteractiveInit = true;
			
			if (_isVCEditor) return;

			var el = this;
			el.style.cursor = 'pointer';

			var qX = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3.out' });
			var qY = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3.out' });

			el.addEventListener('mousemove', function(e) {
				var r = el.getBoundingClientRect();
				// Use 0.45 for a stronger pull
				var x = (e.clientX - (r.left + r.width/2)) * 0.45; 
				var y = (e.clientY - (r.top + r.height/2)) * 0.45;
				qX(x); qY(y);
			});
			
			el.addEventListener('mouseleave', function() { 
				qX(0); qY(0); 
			});
		});
	}

	function initDynamicDecoders() {
		if (!window.ScrollTrigger) { return; }

		// Matrix Scramble
		$('.vc_custom_heading.thb-dynamic-scramble').each(function() {
			if (this._thbScrambleInit) return;
			this._thbScrambleInit = true;
			
			if (_isVCEditor) return;

			var el = this;
			var targetText = el.innerText.trim();
			var charsList = '!<>-_\\/[]{}—=+*^?#________ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
			
			el.style.opacity = 0;

			var maxFrames = 35; // Default: Fast
			if (el.classList.contains('thb-scramble-medium')) { maxFrames = 60; }
			else if (el.classList.contains('thb-scramble-slow')) { maxFrames = 90; }

			ScrollTrigger.create({
				trigger: el,
				start: 'top 85%',
				onEnter: function() {
					el.style.opacity = 1;
					var length = targetText.length;
					var frame = 0;

					var timer = setInterval(function(){
						var output = '';
						var progress = frame / maxFrames;

						for (var i = 0; i < length; i++) {
							if (i < progress * length) {
								output += targetText[i];
							} else {
								output += charsList[Math.floor(Math.random() * charsList.length)];
							}
						}

						el.innerText = output;
						frame++;

						if (frame > maxFrames) {
							clearInterval(timer);
							el.innerText = targetText;
						}
					}, 35);
				}
			});
		});
	}

	// ------------------------------------------------------------------
	// Boot
	// ------------------------------------------------------------------
	function bootAll() {
		initParallax();
		initPinned();
		initHorizontal();
		initMarquee();
		initMaskReveal();
		initSplitReveal();
		initTilt();
		initScrub();
		initCounterPlus();
		initFloater();
		initProgressBar();
		initCustomCursor();
		initColorChangeSections();
		initStickyColumns();
		initExitAnimations();
		initScrollAnimations();
		initHoverAnimations();
		initTypographyReveals();
		initScrollDynamics();
		initKineticMarquees();
		initInteractiveHovers();
		initDynamicDecoders();

		// ── WPBakery editor: re-scan when elements are added / updated ──────
		// WPBakery re-renders shortcodes via AJAX when the user edits a widget
		// or drops a new one onto the canvas. Without a MutationObserver the
		// new DOM element would never be picked up by initSplitReveal().
		if (_isVCEditor && window.MutationObserver) {
			var _vcObserver = new MutationObserver(function (mutations) {
				var needsScan = false;
				mutations.forEach(function (m) {
					m.addedNodes.forEach(function (node) {
						if (node.nodeType !== 1) { return; }
						if (
							(node.matches && node.matches('[data-thb-split]')) ||
							node.querySelector('[data-thb-split]')
						) {
							needsScan = true;
						}
					});
				});
				if (needsScan) { setTimeout(initSplitReveal, 150); }
			});
			_vcObserver.observe(document.body, { childList: true, subtree: true });
		}
	}

	$(document).ready(bootAll);
	$(window).on('load', function () {
		if (window.ScrollTrigger) { window.ScrollTrigger.refresh(); }
	});

})(jQuery);
