
document.addEventListener('DOMContentLoaded', function () {
  // DOM refs
  var launcher = document.getElementById('sg-launcher');
  var wrapper = document.getElementById('sg-wrapper');
  var closeBtn = document.getElementById('sg-close');
  var bodyEl = document.getElementById('sg-body');
  var secondaryEl = document.getElementById('sg-secondary');
  var suggestionsEl = document.getElementById('sg-suggestions');
  var inputForm = document.getElementById('sg-input-form');
  var inputEl = document.getElementById('sg-input');
  var navButtons = document.querySelectorAll('.sg-nav-btn');

  // State
  var currentMode = 'shop';
  var awaitingPrice = false;
  var awaitingOrderId = false;
  var awaitingEligibilityStep = 0;
  var userName = null; // for light personalised replies later

  /* --- Utilities --- */

  function formatINR(num) {
    return '₹' + Number(num).toLocaleString('en-IN');
  }

  function scrollToBottom() {
    if (!bodyEl) return;
    bodyEl.scrollTop = bodyEl.scrollHeight;
  }

  function botMessage(html) {
    if (!bodyEl) return;
    var row = document.createElement('div');
    row.className = 'sg-row bot';
    var avatar = document.createElement('div');
    avatar.className = 'sg-avatar';
    var bubble = document.createElement('div');
    bubble.className = 'sg-bubble';
    bubble.innerHTML = html;
    row.appendChild(avatar);
    row.appendChild(bubble);
    bodyEl.appendChild(row);
    scrollToBottom();
  }

  function userMessage(text) {
    if (!bodyEl) return;
    var row = document.createElement('div');
    row.className = 'sg-row user';
    var bubble = document.createElement('div');
    bubble.className = 'sg-bubble';
    bubble.textContent = text;
    row.appendChild(bubble);
    bodyEl.appendChild(row);
    scrollToBottom();
  }

  function extractAmount(text) {
    var cleaned = text.replace(/[,₹]/g, '');
    var match = cleaned.match(/\d{3,7}/);
    return match ? parseInt(match[0], 10) : null;
  }

  // Detect cross-mode intent from free text
  function detectCrossIntent(text) {
    var lower = text.toLowerCase();
    var hasAmount = !!extractAmount(text);

    if (lower.indexOf('order') !== -1 || lower.indexOf('tracking') !== -1 || lower.indexOf('delivery') !== -1) {
      return 'orders';
    }
    if (lower.indexOf('reject') !== -1 || lower.indexOf('approval') !== -1 || lower.indexOf('eligible') !== -1 || lower.indexOf('limit') !== -1) {
      return 'eligibility';
    }
    if (hasAmount && (lower.indexOf('emi') !== -1 || lower.indexOf('per month') !== -1)) {
      return 'emi';
    }
    if (lower.indexOf('buy') !== -1 || lower.indexOf('mobile') !== -1 || lower.indexOf('laptop') !== -1 || lower.indexOf('tv') !== -1) {
      return 'shop';
    }
    return null;
  }

  function switchMode(mode, fromUser) {
    if (mode === currentMode) return;
    currentMode = mode;
    awaitingPrice = false;
    awaitingOrderId = false;
    awaitingEligibilityStep = 0;

    // highlight nav
    navButtons.forEach(function (btn) {
      if (btn.getAttribute('data-mode') === mode) btn.classList.add('active');
      else btn.classList.remove('active');
    });

    if (!fromUser) {
      botMessage(getModeIntro(mode));
    }
    renderModeUI();
  }

  function getModeIntro(mode) {
    if (mode === 'emi') {
      return '📊 <strong>EMI planner:</strong> Tell me a price (e.g. 25999) and I\'ll show 3 / 6 / 9 month EMIs with simple language you can show to a first-time credit user.';
    }
    if (mode === 'orders') {
      return '📦 <strong>Orders:</strong> Ask things like “track my order”, “delivery delayed”, or “EMI started but product not received”. I\'ll respond the way Snapmint support should.';
    }
    if (mode === 'eligibility') {
      awaitingEligibilityStep = 1;
      return '✅ <strong>Eligibility:</strong> I\'ll turn approval logic into a conversation. First, have you shopped with Snapmint before? (yes/no)';
    }
    return '🛒 <strong>Shop:</strong> I can recommend EMI‑friendly categories, safe ticket sizes, and how this assistant can sit on PDP / category pages.';
  }

  /* --- Initialisation --- */

  function initChat() {
    if (!bodyEl || bodyEl.getAttribute('data-initialised') === '1') return;
    bodyEl.setAttribute('data-initialised', '1');
    botMessage('Hi, I\'m <strong>SmartGuide</strong>. Inside Snapmint I would help users choose what to buy, understand EMIs, and stay calm after purchase.');
    botMessage('You can type in natural language or use the tabs above. Try something like: “EMI for 25,000 phone”, “track my order”, or “why was I rejected?”.');
    renderModeUI();
  }

  /* --- UI rendering --- */

  function renderModeUI() {
    // suggestions chips
    if (!suggestionsEl) return;
    suggestionsEl.innerHTML = '';
    var chips = [];

    if (currentMode === 'shop') {
      chips = [
        'Show me safe starter EMIs',
        'Mobile upgrade on Snapmint',
        'What can I buy under ₹2,000 / month?',
        'How would you use this on a product page?'
      ];
    } else if (currentMode === 'emi') {
      chips = [
        'EMI for ₹25,000 phone',
        'Compare 3 vs 6 vs 9 month EMI',
        'Lowest EMI for ₹40,000 laptop',
        'Explain no‑cost vs low‑cost EMI'
      ];
    } else if (currentMode === 'orders') {
      chips = [
        'Track my latest order',
        'Delivery is delayed',
        'How do returns work?',
        'EMI started but product not received'
      ];
    } else if (currentMode === 'eligibility') {
      chips = [
        'Why was my application rejected?',
        'What impacts my Snapmint limit?',
        'How to increase approval chances?',
        'What documents do I need?'
      ];
    }

    chips.forEach(function (label) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'sg-chip';
      chip.textContent = label;
      chip.addEventListener('click', function () {
        handleUserInput(label);
      });
      suggestionsEl.appendChild(chip);
    });

    // secondary cards per tab
    if (!secondaryEl) return;
    secondaryEl.innerHTML = '';

    if (currentMode === 'shop') {
      var shopCards = [
        {
          title: 'Mobile upgrades',
          desc: 'Nudge users from low-end phones to stable 5G options.',
          meta: 'Typical ticket: ' + formatINR(15000) + '–' + formatINR(25000),
          prompt: 'Help me pick a mobile upgrade.'
        },
        {
          title: 'First‑time credit shoppers',
          desc: 'Safer ticket sizes & categories for new-to-credit customers.',
          meta: 'Ticket: ' + formatINR(5000) + '–' + formatINR(12000),
          prompt: 'I\'m a first‑time Snapmint user. What should I start with?'
        },
        {
          title: 'Big appliances',
          desc: 'ACs, fridges, TVs where EMI sticks like a subscription.',
          meta: 'Monthly comfort zone: ' + formatINR(1500) + '–' + formatINR(3000),
          prompt: 'Recommend appliance EMIs that feel comfortable monthly.'
        },
        {
          title: 'Lifestyle & accessories',
          desc: 'Headphones, watches, cycles – great for repeat usage & upsell.',
          meta: 'Great for building repayment history.',
          prompt: 'What lifestyle purchases work best with Snapmint?'
        }
      ];
      shopCards.forEach(function (c) {
        createCard(c);
      });
    } else if (currentMode === 'emi') {
      var emiCards = [
        {
          title: 'Safe starter EMI',
          desc: 'Explain EMIs using smaller examples so users don\'t get scared.',
          meta: 'Eg: ' + formatINR(5000) + ' over 3 / 6 months.',
          prompt: 'Explain EMIs using a small example.'
        },
        {
          title: 'Stretch vs comfort',
          desc: 'Compare “comfortable” vs “stretch” EMIs for same price.',
          meta: 'Helps users self‑select tenure.',
          prompt: 'Show me comfortable vs stretch EMI for ₹30,000.'
        },
        {
          title: 'No‑cost vs low‑cost',
          desc: 'Clarify merchant‑subsidised vs low‑interest EMIs.',
          meta: 'Reduces confusion / mistrust.',
          prompt: 'Explain no‑cost vs low‑cost EMI.'
        },
        {
          title: 'Pre‑approved offers',
          desc: 'How SmartGuide could surface pre‑approved deals inside chat.',
          meta: 'Higher conversion with less effort.',
          prompt: 'How would you show pre‑approved offers?'
        }
      ];
      emiCards.forEach(function (c) { createCard(c); });
    } else if (currentMode === 'orders') {
      var orderCards = [
        {
          title: 'Track order',
          desc: 'Single view of merchant tracking + EMI status.',
          meta: 'Reduces “where is my order?” tickets.',
          prompt: 'Track my latest order.'
        },
        {
          title: 'Delayed delivery',
          desc: 'Explain what happens to EMIs if delivery is delayed.',
          meta: 'Avoids panic when shipment is late.',
          prompt: 'Delivery is delayed, what happens to my EMI?'
        },
        {
          title: 'Return / replacement',
          desc: 'Visual timeline of return, refund, and EMI adjustment.',
          meta: 'Keeps users calm during returns.',
          prompt: 'How do returns work with Snapmint?'
        },
        {
          title: 'EMI started, product missing',
          desc: 'Edge case handling with clear next steps.',
          meta: 'Critical trust moment for BNPL.',
          prompt: 'EMI started but product not received.'
        }
      ];
      orderCards.forEach(function (c) { createCard(c); });
    } else if (currentMode === 'eligibility') {
      var eligCards = [
        {
          title: 'Rejected application',
          desc: 'Explain which bucket the user falls into & what to fix.',
          meta: 'Turns “no” into a guided next step.',
          prompt: 'Why was my application rejected?'
        },
        {
          title: 'Low limit',
          desc: 'Show how usage & repayment can expand limits.',
          meta: 'Drives healthy repeat behaviour.',
          prompt: 'My Snapmint limit feels low. Why?'
        },
        {
          title: 'Increase chances',
          desc: 'Concrete checklist to improve approval odds.',
          meta: 'Makes underwriting feel fair.',
          prompt: 'How can I increase my chances of approval?'
        },
        {
          title: 'Documentation & KYC',
          desc: 'Clarify exact docs needed; reduce drop‑offs.',
          meta: 'Great place to integrate upload flows.',
          prompt: 'What documents do I need for Snapmint?'
        }
      ];
      eligCards.forEach(function (c) { createCard(c); });
    }
  }

  function createCard(cfg) {
    var card = document.createElement('article');
    card.className = 'sg-card-mini';
    card.innerHTML =
      '<div class="sg-pill">Use case</div>' +
      '<div style="font-weight:600;margin-bottom:0.15rem;">' + cfg.title + '</div>' +
      '<div style="font-size:0.72rem;color:#cbd5f5;margin-bottom:0.25rem;">' + cfg.desc + '</div>' +
      '<div style="font-size:0.7rem;color:#9ca3af;">' + cfg.meta + '</div>';
    card.addEventListener('click', function () {
      handleUserInput(cfg.prompt);
    });
    secondaryEl.appendChild(card);
  }

  /* --- Intent handlers --- */

  function handleUserInput(text) {
    userMessage(text);

    // Global cross-intent routing before mode-specific handling
    var cross = detectCrossIntent(text);
    if (cross && cross !== currentMode && !awaitingPrice && !awaitingOrderId && awaitingEligibilityStep === 0) {
      switchMode(cross, true); // fromUser=true
    }

    if (awaitingPrice) return handlePriceFlow(text);
    if (awaitingOrderId) return handleOrderIdFlow(text);

    if (currentMode === 'emi') return handleEmiIntent(text);
    if (currentMode === 'orders') return handleOrderIntent(text);
    if (currentMode === 'eligibility') return handleEligibilityIntent(text);
    return handleShopIntent(text);
  }

  // SHOP
  function handleShopIntent(text) {
    var lower = text.toLowerCase();
    var amount = extractAmount(text);

    if (amount && (lower.indexOf('emi') !== -1 || lower.indexOf('month') !== -1)) {
      switchMode('emi', true);
      botMessage('Looks like you\'re thinking about EMIs. Let me break it down.');
      return showEmiBreakup(amount);
    }

    if (lower.indexOf('mobile') !== -1) {
      botMessage(
        'For mobiles, SmartGuide would live on the product page and:\n' +
        '• show a clear EMI snapshot for 3 / 6 / 9 months\n' +
        '• highlight if the user is likely to be approved\n' +
        '• suggest alternatives in the same monthly budget.\n\n' +
        'That keeps users inside Snapmint instead of bouncing to “research” elsewhere.'
      );
    } else if (lower.indexOf('first-time') !== -1 || lower.indexOf('first time') !== -1) {
      botMessage(
        'For first‑time credit shoppers, I\'d steer them towards safer ticket sizes (₹5k–₹12k) and categories like headphones, smartwatches, or small appliances.\n' +
        'SmartGuide can tell them upfront: “this is a safe starting EMI, repay this and we\'ll likely increase your limit.”'
      );
    } else if (lower.indexOf('appliance') !== -1 || lower.indexOf('ac') !== -1 || lower.indexOf('fridge') !== -1 || lower.indexOf('tv') !== -1) {
      botMessage(
        'For big appliances, EMIs behave like a subscription. SmartGuide can compare:\n' +
        '• shorter tenure = higher EMI but less total cost\n' +
        '• longer tenure = lower EMI but more overall.\n\n' +
        'In a real build, I\'d A/B test which comparison view improves conversion without spiking NPA risk.'
      );
    } else if (lower.indexOf('product page') !== -1 || lower.indexOf('pdp') !== -1) {
      botMessage(
        'On a product page, SmartGuide would sit near the price and do three things:\n' +
        '1) show personalised EMI instantly\n' +
        '2) explain eligibility in one line (e.g., “high chance of approval”)\n' +
        '3) let users simulate tenure without leaving the page.\n\n' +
        'This reduces funnel friction and makes Snapmint the default way to pay.'
      );
    } else if (amount || lower.indexOf('budget') !== -1) {
      var budget = amount || 2000;
      botMessage(
        'If a user says “my budget is around ' + formatINR(budget) + ' per month”, SmartGuide can:\n' +
        '• reverse‑calculate recommended price bands\n' +
        '• highlight categories where approval is most likely\n' +
        '• avoid showing aspirational but risky products.\n\n' +
        'That is how I\'d tie UX to portfolio quality as a PM.'
      );
    } else {
      botMessage(
        'In Shop mode I mainly:\n' +
        '• translate budgets into safe EMIs\n' +
        '• point users to healthy categories for Snapmint\n' +
        '• explain where this assistant would live in the app.\n\n' +
        'Try asking about mobiles, appliances, first‑time users, or a monthly budget.'
      );
    }
  }

  // EMI
  function handleEmiIntent(text) {
    var lower = text.toLowerCase();
    var amount = extractAmount(text);

    if (lower.indexOf('no-cost') !== -1 || lower.indexOf('no cost') !== -1) {
      botMessage(
        'No‑cost EMI usually means the merchant (or brand) is subsidising the interest.\n' +
        'Low‑cost EMI means there is still a small interest or fee, but it\'s often cheaper than revolving credit.\n\n' +
        'Inside Snapmint, SmartGuide could be explicit: “This plan is truly no‑cost, this one has ~X% effective rate” so users don\'t feel tricked.'
      );
      return;
    }

    if (!amount) {
      awaitingPrice = true;
      botMessage('Sure — what\'s the approximate product price you have in mind? (just type a number like 25999)');
      return;
    }

    var wantsCompare = (lower.indexOf('compare') !== -1 || lower.indexOf('vs') !== -1);
    showEmiBreakup(amount, wantsCompare);
  }

  function handlePriceFlow(text) {
    var amount = extractAmount(text);
    if (!amount) {
      botMessage('I couldn\'t find a price there. Please send just the number, like <strong>18999</strong>.');
      return;
    }
    awaitingPrice = false;
    showEmiBreakup(amount, true);
  }

  function showEmiBreakup(amount, explain) {
    var plans = [3, 6, 9];
    var html = '<strong>Here\'s a quick EMI view for ' + formatINR(amount) + ':</strong><br/><br/><ul style="padding-left:1rem;margin:0;">';
    plans.forEach(function (m) {
      var base = amount / m;
      var withFee = base * 1.02;
      html += '<li><strong>' + m + ' months</strong> · ≈ <strong>' + formatINR(Math.round(withFee)) + '</strong> / month</li>';
    });
    html += '</ul>';
    if (explain) {
      html += '<br/><span style="font-size:0.7rem;color:#9ca3af;">Shorter tenures mean higher monthly EMI but lower overall cost; longer tenures flip that. In production, SmartGuide would plug into Snapmint\'s pricing APIs and show real plans, not approximations.</span>';
    }
    botMessage(html);
  }

  // ORDERS
  function handleOrderIntent(text) {
    var lower = text.toLowerCase();

    if (lower.indexOf('delayed') !== -1 || lower.indexOf('late') !== -1) {
      botMessage(
        'If delivery is delayed, SmartGuide can reassure the user:\n' +
        '• EMIs usually start only after shipment/delivery confirmation\n' +
        '• if an EMI accidentally starts, Snapmint will adjust once the partner updates status.\n\n' +
        'Instead of a static FAQ, the bot can show the exact order + expected next update.'
      );
      return;
    }

    if (lower.indexOf('not received') !== -1 || (lower.indexOf('emi') !== -1 && lower.indexOf('started') !== -1)) {
      botMessage(
        '“EMI started but product not received” is a high‑anxiety moment.\n\n' +
        'SmartGuide should:\n' +
        '1) show latest merchant status\n' +
        '2) confirm if EMIs can be paused/adjusted\n' +
        '3) open a one‑click ticket if both disagree.\n\n' +
        'That keeps trust high without forcing the user to hunt for support numbers.'
      );
      return;
    }

    if (lower.indexOf('return') !== -1 || lower.indexOf('refund') !== -1) {
      botMessage(
        'Here\'s how I\'d explain returns in Snapmint language:\n' +
        '• start return/refund from the merchant app/site\n' +
        '• once pickup/cancellation is confirmed, Snapmint adjusts EMIs\n' +
        '• any paid instalments are refunded or offset as per policy.\n\n' +
        'In the real product, SmartGuide would show a visual timeline for that specific order instead of generic text.'
      );
      return;
    }

    // tracking generic
    if (lower.indexOf('track') !== -1 || lower.indexOf('where') !== -1 || lower.indexOf('status') !== -1) {
      awaitingOrderId = true;
      botMessage('Got it. Paste an order ID (e.g. <code>SM12345</code>) and I\'ll simulate how Snapmint could show its journey.');
      return;
    }

    // fallback
    botMessage(
      'In Orders mode, I\'m optimised for tracking, delays, returns, and unusual EMI situations.\n' +
      'Try asking to track an order, report a delay, or say “EMI started but product not received”.'
    );
  }

  function handleOrderIdFlow(text) {
    awaitingOrderId = false;
    var id = text.trim();
    botMessage(
      'Example journey for <strong>' + id + '</strong>:\n' +
      '• <strong>Order placed</strong> – partner confirmed\n' +
      '• <strong>Shipped</strong> – tracking link available\n' +
      '• <strong>Out for delivery</strong> – EMI start date locked\n' +
      '• <strong>Delivered</strong> – repayment schedule visible in app.\n\n' +
      'In production, SmartGuide would read live data from merchant + Snapmint so the user never has to guess.'
    );
  }

  // ELIGIBILITY
  function handleEligibilityIntent(text) {
    var lower = text.toLowerCase();

    if (awaitingEligibilityStep === 1) {
      awaitingEligibilityStep = 2;
      botMessage('Great. Next, is your PAN + KYC updated and linked to an active bank account? (yes/no)');
      return;
    }
    if (awaitingEligibilityStep === 2) {
      awaitingEligibilityStep = 3;
      botMessage('Last one — any missed EMIs or card payments in the last 12 months? (yes/no)');
      return;
    }
    if (awaitingEligibilityStep === 3) {
      awaitingEligibilityStep = 0;
      botMessage(
        'Using those three answers, SmartGuide can show a simple “high / medium / low” approval chance with a short explanation.\n' +
        'That feels much fairer than a silent rejection and nudges users towards behaviours that actually help them get approved.'
      );
      return;
    }

    if (lower.indexOf('reject') !== -1) {
      botMessage(
        'Most rejections fall into a few buckets:\n' +
        '• incomplete or inconsistent KYC\n' +
        '• very recent missed EMIs / card dues\n' +
        '• extremely thin or risky credit history.\n\n' +
        'SmartGuide would tell the user which bucket is likely and point them to concrete next steps instead of leaving them guessing.'
      );
      return;
    }

    if (lower.indexOf('limit') !== -1 && (lower.indexOf('low') !== -1 || lower.indexOf('less') !== -1)) {
      botMessage(
        'Limits depend on income signals, existing credit utilisation, and your history with Snapmint.\n' +
        'The assistant can say: “right now we\'re conservative because of X; build 3–4 successful repayments and we can re‑evaluate.”'
      );
      return;
    }

    if (lower.indexOf('increase') !== -1 || lower.indexOf('chance') !== -1) {
      botMessage(
        'To increase approval chances:\n' +
        '• keep KYC updated\n' +
        '• avoid recent missed payments\n' +
        '• start with smaller tickets and repay on time\n' +
        '• keep overall credit utilisation reasonable.\n\n' +
        'As a PM, I\'d turn these into personalised nudges inside the app instead of one‑time FAQs.'
      );
      return;
    }

    if (lower.indexOf('document') !== -1 || lower.indexOf('kyc') !== -1 || lower.indexOf('pan') !== -1) {
      botMessage(
        'Typically you need:\n' +
        '• PAN for identity\n' +
        '• basic KYC (name, DOB, address)\n' +
        '• a mobile number linked to your bank / KYC\n' +
        '• sometimes additional proof for higher limits.\n\n' +
        'SmartGuide can walk users through each step and plug in document upload right inside the conversation.'
      );
      return;
    }

    botMessage(
      'Eligibility mode is designed to make underwriting feel transparent. Ask why you were rejected, how limits work, or what to do to improve your chances.'
    );
  }

  /* --- Event wiring --- */

  if (launcher && wrapper) {
    launcher.addEventListener('click', function () {
      wrapper.classList.toggle('sg-hidden');
      if (!wrapper.classList.contains('sg-hidden')) initChat();
    });
  }

  if (closeBtn && wrapper) {
    closeBtn.addEventListener('click', function () {
      wrapper.classList.add('sg-hidden');
    });
  }

  if (navButtons && navButtons.length) {
    navButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-mode') || 'shop';
        switchMode(mode, false);
      });
    });
  }

  if (inputForm && inputEl) {
    inputForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = inputEl.value.trim();
      if (!text) return;
      handleUserInput(text);
      inputEl.value = '';
    });
  }

  // Auto open for demo
  if (wrapper) {
    wrapper.classList.remove('sg-hidden');
  }
  initChat();
});
