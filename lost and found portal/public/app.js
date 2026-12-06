const $ = selector => document.querySelector(selector);

let me = null;
let toastTimer;

const categoryIcons = {
  Accessories: '✦',
  Electronics: '⌁',
  Stationery: '▤',
  Keys: '⚿',
  Documents: '▧',
  Clothing: '⌑',
  Bottles: '◒',
  Other: '◇'
};

// ================= API HELPER =================

async function api(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { 'Content-Type': 'application/json' }),
      ...(options.headers || {})
    }
  });

  let data = {};

  try {
    data = await res.json();
  } catch {}

  if (!res.ok) {
    throw new Error(
      data.error ||
      data.errors?.join(' ') ||
      'Something went wrong.'
    );
  }

  return data;
}

// ================= GENERAL HELPERS =================

function toast(message) {
  const element = $('#toast');

  element.textContent = message;
  element.classList.add('show');

  clearTimeout(toastTimer);

  toastTimer = setTimeout(
    () => element.classList.remove('show'),
    2600
  );
}

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function formatDate(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(
    'en-IN',
    {
      day: 'numeric',
      month: 'short'
    }
  );
}

function openModal(kicker, title, html) {
  $('#modal-kicker').textContent = kicker;
  $('#modal-title').textContent = title;
  $('#modal-content').innerHTML = html;

  $('#modal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  $('#modal').classList.add('hidden');
  document.body.style.overflow = '';
}

function formError(form, message) {
  let element = form.querySelector('.form-error');

  if (!element) {
    element = document.createElement('div');
    element.className = 'form-error';
    form.prepend(element);
  }

  element.textContent = message;
}

// ================= USER AUTHENTICATION =================

async function refreshMe() {
  me = (await api('/api/auth/me')).user;

  const nav = $('#nav-actions');

  nav.innerHTML = me
    ? `
      <button class="btn btn-quiet" id="dashboard-open">
        ${escapeHTML(me.name.split(' ')[0])}’s dashboard
      </button>

      <button class="btn btn-dark" id="report-open">
        ＋ Report an item
      </button>
    `
    : `
      <button class="btn btn-quiet" id="login-open">
        Log in
      </button>

      <button class="btn btn-dark" id="report-open">
        ＋ Report an item
      </button>
    `;

  bindNav();
}

function bindNav() {
  $('#login-open')?.addEventListener(
    'click',
    () => authModal()
  );

  $('#report-open')?.addEventListener(
    'click',
    () => reportModal()
  );

  $('#dashboard-open')?.addEventListener(
    'click',
    dashboard
  );
}

// ================= LOGIN AND REGISTER MODAL =================

function authModal(mode = 'login') {
  const register = mode === 'register';

  openModal(
    register ? 'JOIN THE COMMUNITY' : 'WELCOME BACK',
    register ? 'Let’s get you started.' : 'Good to see you.',
    `
      <form class="modal-form" id="auth-form">

        ${register ? `
          <label>
            Your name
            <input
              name="name"
              required
              minlength="2"
              maxlength="80"
              autocomplete="name"
              placeholder="First and last name"
            >
          </label>
        ` : ''}

        <label>
          University email
          <input
            name="email"
            type="email"
            required
            autocomplete="email"
            placeholder="you@sai.edu"
          >
        </label>

        <label>
          Password
          <input
            name="password"
            type="password"
            required
            minlength="${register ? 8 : 1}"
            autocomplete="${register ? 'new-password' : 'current-password'}"
            placeholder="${register ? 'At least 8 characters' : 'Your password'}"
          >
        </label>

        <button class="btn btn-dark">
          ${register ? 'Create account' : 'Log in'}
          <span>↗</span>
        </button>

      </form>

      <p class="form-switch">
        ${register
          ? 'Already have an account?'
          : 'New to the board?'}

        <button id="switch-auth">
          ${register ? 'Log in' : 'Create an account'}
        </button>
      </p>
    `
  );

  $('#switch-auth').onclick = () => {
    authModal(register ? 'login' : 'register');
  };

  $('#auth-form').onsubmit = async event => {
    event.preventDefault();

    const form = event.currentTarget;

    try {
      const body = Object.fromEntries(
        new FormData(form)
      );

      const data = await api(
        `/api/auth/${register ? 'register' : 'login'}`,
        {
          method: 'POST',
          body: JSON.stringify(body)
        }
      );

      me = data.user;

      closeModal();

      await refreshMe();

      toast(
        `Welcome${register
          ? ', ' + me.name.split(' ')[0]
          : ' back'}!`
      );

      await loadItems();

    } catch (error) {
      formError(form, error.message);
    }
  };
}

// ================= REPORT LOST OR FOUND ITEM =================

function reportModal() {
  if (!me) {
    authModal('login');
    return;
  }

  const today = new Date().toISOString().slice(0, 10);

  openModal(
    'ADD TO THE BOARD',
    'Tell us a little about it.',
    `
      <div class="signed-in-bar">
        ✳
        <b>${escapeHTML(me.name)}</b>
        <span>posting to the campus board</span>
      </div>

      <form class="modal-form" id="item-form">

        <label>
          What happened?
          <select name="type" required>
            <option value="lost">I lost an item</option>
            <option value="found">I found an item</option>
          </select>
        </label>

        <label>
          Item name
          <input
            name="name"
            required
            maxlength="100"
            placeholder="e.g. Blue water bottle"
          >
        </label>

        <label>
          Category
          <select name="category" required>
            ${[
              'Accessories',
              'Electronics',
              'Stationery',
              'Keys',
              'Documents',
              'Clothing',
              'Bottles',
              'Other'
            ].map(category => `
              <option>${category}</option>
            `).join('')}
          </select>
        </label>

        <label>
          Where was it lost or found?
          <input
            name="location"
            required
            maxlength="120"
            placeholder="e.g. Central Library, first floor"
          >
        </label>

        <label>
          Date
          <input
            name="item_date"
            type="date"
            required
            max="${today}"
            value="${today}"
          >
        </label>

        <label>
          A few details
          <textarea
            name="description"
            required
            maxlength="1000"
            placeholder="Color, brand, stickers, anything that might help identify it…"
          ></textarea>
        </label>

        <label>
          Photo (optional)
          <input
            name="image"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
          >
        </label>

        <button class="btn btn-dark">
          Post listing <span>↗</span>
        </button>

      </form>
    `
  );

  $('#item-form').onsubmit = async event => {
    event.preventDefault();

    const form = event.currentTarget;

    try {
      await api('/api/items', {
        method: 'POST',
        body: new FormData(form)
      });

      closeModal();

      toast('Your listing is on the board.');

      await loadItems();

    } catch (error) {
      formError(form, error.message);
    }
  };
}

// ================= CLAIM AN ITEM =================

function claimModal(item) {
  if (!me) {
    authModal('login');
    return;
  }

  openModal(
    'HELP BRING IT HOME',
    'Is this one yours?',
    `
      <p style="font-size:12px;line-height:1.8;color:#718076;margin-top:-8px">
        ${escapeHTML(item.name)}
        ·
        ${escapeHTML(item.location)}
        <br>
        Share a detail that can help the owner verify it belongs to you.
      </p>

      <form class="modal-form" id="claim-form">

        <label>
          Your message
          <textarea
            name="message"
            required
            minlength="10"
            maxlength="1000"
            placeholder="Describe a detail only the owner would know…"
          ></textarea>
        </label>

        <button class="btn btn-dark">
          Send claim <span>↗</span>
        </button>

      </form>
    `
  );

  $('#claim-form').onsubmit = async event => {
    event.preventDefault();

    const form = event.currentTarget;

    try {
      await api(
        `/api/items/${encodeURIComponent(item.id)}/claims`,
        {
          method: 'POST',
          body: JSON.stringify(
            Object.fromEntries(new FormData(form))
          )
        }
      );

      closeModal();

      toast('Claim sent. The listing owner can review it.');

    } catch (error) {
      formError(form, error.message);
    }
  };
}

// ================= LOAD AND DISPLAY ITEMS =================

async function loadItems() {
  const q = new URLSearchParams();

  if ($('#search').value.trim()) {
    q.set('q', $('#search').value.trim());
  }

  if ($('#category-filter').value) {
    q.set('category', $('#category-filter').value);
  }

  if ($('#type-filter').value) {
    q.set('type', $('#type-filter').value);
  }

  if ($('#location-filter').value.trim()) {
    q.set('location', $('#location-filter').value.trim());
  }

  q.set('sort', $('#sort-filter').value);

  try {
    const { items } = await api(`/api/items?${q}`);

    $('#result-count').textContent =
      `${items.length} ${items.length === 1 ? 'listing' : 'listings'} on the board`;

    $('#stat-listings').textContent = items.length;
    $('#stat-found').textContent = 'Students';

    $('#item-grid').innerHTML = items.map(item => `
      <article class="item-card" data-type="${escapeHTML(item.type)}">

        ${
          item.image
            ? `
              <img
                class="item-photo"
                src="${escapeHTML(item.image)}"
                alt="${escapeHTML(item.name)}"
                loading="lazy"
              >
            `
            : `
              <div class="item-photo-placeholder">
                <span>${categoryIcons[item.category] || '◇'}</span>
                <small>No photo added</small>
              </div>
            `
        }

        <div class="item-top">

          <span class="item-emoji">
            ${categoryIcons[item.category] || '◇'}
          </span>

          <span class="badge ${escapeHTML(item.type)}">
            ${escapeHTML(item.type)}
          </span>

          <span class="item-date">
            ${formatDate(item.item_date)}
          </span>

        </div>

        <h3>${escapeHTML(item.name)}</h3>

        <p class="item-desc">
          ${escapeHTML(item.description)}
        </p>

        <div class="item-meta">

          <span>${escapeHTML(item.location)}</span>

          ${
            item.status !== 'open'
              ? `
                <span class="status-pill">
                  ${escapeHTML(item.status)}
                </span>
              `
              : `
                <button
                  class="claim-button"
                  data-claim="${escapeHTML(item.id)}"
                >
                  ${item.type === 'found'
                    ? 'Is this yours?'
                    : 'I found this'} ↗
                </button>
              `
          }

        </div>

      </article>
    `).join('');

    // Handle failed image loads without inline event handlers (CSP-safe).
    document.querySelectorAll('.item-photo').forEach(img => {
      img.addEventListener('error', () => {
        const placeholder = document.createElement('div');
        placeholder.className = 'item-photo-placeholder';
        placeholder.textContent = 'Photo unavailable';
        img.replaceWith(placeholder);
      }, { once: true });
    });

    $('#empty-state').classList.toggle(
      'hidden',
      items.length > 0
    );

    $('#item-grid').classList.toggle(
      'hidden',
      items.length === 0
    );

    document.querySelectorAll('[data-claim]').forEach(button => {
      button.onclick = () => {
        const item = items.find(
          x => String(x.id) === String(button.dataset.claim)
        );

        if (item) {
          claimModal(item);
        }
      };
    });

  } catch (error) {
    $('#result-count').textContent = error.message;
  }
}

// ================= USER AND ADMIN DASHBOARD =================

async function dashboard() {
  if (!me) {
    authModal('login');
    return;
  }

  try {
    const { items, claims } = await api('/api/dashboard');

    let html = `
      <div class="signed-in-bar">
        ✳
        <b>${escapeHTML(me.name)}</b>
        <span>${escapeHTML(me.email)} · ${escapeHTML(me.role)}</span>
      </div>

      <h3 style="font:700 14px var(--display)">
        Your listings
      </h3>
    `;

    html += items.length
      ? `
        <ul class="dashboard-list">
          ${items.map(item => `
            <li>
              <span>
                <b>${escapeHTML(item.name)}</b>
                <small>
                  ${escapeHTML(item.type)}
                  ·
                  ${escapeHTML(item.location)}
                </small>
              </span>

              <span class="status-pill">
                ${escapeHTML(item.status)}
              </span>
            </li>
          `).join('')}
        </ul>
      `
      : `
        <p style="font-size:11px;color:#879087">
          You have not posted a listing yet.
        </p>
      `;

    html += `
      <h3 style="font:700 14px var(--display);margin-top:22px">
        Claims & requests
      </h3>
    `;

    html += claims.length
      ? `
        <ul class="dashboard-list">
          ${claims.map(claim => {
            const isOwner =
              String(claim.owner_id) === String(me.id);

            return `
              <li>

                <span>
                  <b>${escapeHTML(claim.item_name)}</b>

                  <small>
                    ${isOwner
                      ? 'Claim on your listing'
                      : 'Your claim'}
                    ·
                    ${escapeHTML(claim.message)}
                  </small>
                </span>

                ${
                  isOwner && claim.status === 'pending'
                    ? `
                      <span>
                        <button
                          class="claim-button"
                          data-review="${escapeHTML(claim.id)}"
                          data-status="approved"
                        >
                          Approve
                        </button>

                        <button
                          class="claim-button"
                          data-review="${escapeHTML(claim.id)}"
                          data-status="rejected"
                        >
                          Reject
                        </button>
                      </span>
                    `
                    : `
                      <span class="status-pill">
                        ${escapeHTML(claim.status)}
                      </span>
                    `
                }

              </li>
            `;
          }).join('')}
        </ul>
      `
      : `
        <p style="font-size:11px;color:#879087">
          No claims to show yet.
        </p>
      `;

    // ================= ADMIN SECTION =================

    if (me.role === 'admin') {
      const { stats } = await api('/api/admin/stats');
      const all = await api('/api/items');

      html += `
        <h3 style="font:700 14px var(--display);margin-top:22px">
          Portal overview
        </h3>

        <div class="admin-stats">
          ${Object.entries(stats).map(([key, value]) => `
            <div>
              <b>${value}</b>
              <span>${key.replace(/[A-Z]/g, ' $&')}</span>
            </div>
          `).join('')}
        </div>

        <h3 style="font:700 14px var(--display);margin-top:18px">
          Manage listings
        </h3>

        <ul class="dashboard-list">
          ${all.items.map(item => `
            <li>
              <span>
                <b>${escapeHTML(item.name)}</b>
                <small>
                  ${escapeHTML(item.type)}
                  ·
                  ${escapeHTML(item.location)}
                </small>
              </span>

              <span>
                <select
                  data-item-status="${escapeHTML(item.id)}"
                  aria-label="Update ${escapeHTML(item.name)} status"
                  style="font:10px var(--sans);padding:4px;border:1px solid #dfe3da;border-radius:4px"
                >
                  ${['open', 'claimed', 'returned', 'closed'].map(status => `
                    <option ${status === item.status ? 'selected' : ''}>
                      ${status}
                    </option>
                  `).join('')}
                </select>
              </span>
            </li>
          `).join('')}
        </ul>

        <button
          class="btn btn-outline"
          id="admin-claims"
          style="margin-top:13px"
        >
          Review all claims
        </button>
      `;
    }

    html += `
      <button
        class="btn btn-quiet"
        id="logout"
        style="margin-top:16px"
      >
        Log out
      </button>
    `;

    openModal(
      me.role === 'admin'
        ? 'ADMIN DASHBOARD'
        : 'YOUR DASHBOARD',
      'A little campus progress.',
      html
    );

    // ================= REVIEW USER CLAIMS =================

    document.querySelectorAll('[data-review]').forEach(button => {
      button.onclick = async () => {
        try {
          await api(
            `/api/claims/${encodeURIComponent(button.dataset.review)}`,
            {
              method: 'PATCH',
              body: JSON.stringify({
                status: button.dataset.status
              })
            }
          );

          toast(`Claim ${button.dataset.status}.`);

          await dashboard();

        } catch (error) {
          toast(error.message);
        }
      };
    });

    // ================= ADMIN ITEM STATUS =================

    document.querySelectorAll('[data-item-status]').forEach(select => {
      select.onchange = async () => {
        try {
          await api(
            `/api/items/${encodeURIComponent(select.dataset.itemStatus)}`,
            {
              method: 'PATCH',
              body: JSON.stringify({
                status: select.value
              })
            }
          );

          toast('Listing status updated.');

          await loadItems();

        } catch (error) {
          toast(error.message);
        }
      };
    });

    // ================= ADMIN CLAIMS =================

    $('#admin-claims')?.addEventListener('click', async () => {
      try {
        const { claims: allClaims } =
          await api('/api/admin/claims');

        openModal(
          'ADMIN DASHBOARD',
          'All claim requests.',
          allClaims.length
            ? `
              <ul class="dashboard-list">
                ${allClaims.map(claim => `
                  <li>
                    <span>
                      <b>${escapeHTML(claim.item_name)}</b>
                      <small>
                        ${escapeHTML(claim.claimant_name)}
                        ·
                        ${escapeHTML(claim.message)}
                      </small>
                    </span>

                    ${
                      claim.status === 'pending'
                        ? `
                          <span>
                            <button
                              class="claim-button"
                              data-admin-review="${escapeHTML(claim.id)}"
                              data-admin-status="approved"
                            >
                              Approve
                            </button>

                            <button
                              class="claim-button"
                              data-admin-review="${escapeHTML(claim.id)}"
                              data-admin-status="rejected"
                            >
                              Reject
                            </button>
                          </span>
                        `
                        : `
                          <span class="status-pill">
                            ${escapeHTML(claim.status)}
                          </span>
                        `
                    }
                  </li>
                `).join('')}
              </ul>
            `
            : '<p>No claims have been submitted.</p>'
        );

        document.querySelectorAll('[data-admin-review]').forEach(button => {
          button.onclick = async () => {
            try {
              await api(
                `/api/claims/${encodeURIComponent(button.dataset.adminReview)}`,
                {
                  method: 'PATCH',
                  body: JSON.stringify({
                    status: button.dataset.adminStatus
                  })
                }
              );

              toast(`Claim ${button.dataset.adminStatus}.`);

              await dashboard();

            } catch (error) {
              toast(error.message);
            }
          };
        });

      } catch (error) {
        toast(error.message);
      }
    });

    // ================= LOGOUT =================

    $('#logout').onclick = async () => {
      try {
        await api('/api/auth/logout', {
          method: 'POST'
        });

        me = null;

        closeModal();

        await refreshMe();
        await loadItems();

        toast('You have logged out.');

      } catch (error) {
        toast(error.message);
      }
    };

  } catch (error) {
    toast(error.message);
  }
}

// ================= INITIALIZE WEBSITE =================

async function init() {
  try {
    await refreshMe();
  } catch (error) {
    console.error('Could not load user session:', error);
  }

  await loadItems();

  $('#search-button').onclick = loadItems;

  $('#clear-filters').onclick = () => {
    $('#search').value = '';
    $('#category-filter').value = '';
    $('#type-filter').value = '';
    $('#location-filter').value = '';
    $('#sort-filter').value = 'newest';

    loadItems();
  };

  $('#search').addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      loadItems();
    }
  });

  $('#empty-report').onclick = reportModal;
  $('#hero-report').onclick = reportModal;
  $('#cta-report').onclick = reportModal;

  $('#modal-close').onclick = closeModal;

  $('#modal').addEventListener('click', event => {
    if (event.target.id === 'modal') {
      closeModal();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeModal();
    }
  });
}

document.addEventListener('DOMContentLoaded', init);