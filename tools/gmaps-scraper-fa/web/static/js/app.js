// app.js drives the whole UI with plain fetch() calls instead of a CDN
// library (htmx, etc.). This app is meant to run fully offline once the
// exe has started -- a user behind a flaky VPN should never see a blank
// page just because a JS asset failed to load from the internet.
(function () {
  'use strict';

  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }

  function showError(message) {
    var box = qs('#error-container');
    if (box) {
      box.textContent = message;
    }
  }

  function clearError() {
    var box = qs('#error-container');
    if (box) {
      box.textContent = '';
    }
  }

  function setSpinner(visible) {
    var spinner = qs('#spinner');
    if (spinner) {
      spinner.classList.toggle('is-active', visible);
    }
  }

  // ---- job submission ----------------------------------------------------

  function bindForm() {
    var form = qs('#scrape-form');
    if (!form) {
      return;
    }

    form.addEventListener('submit', function (evt) {
      evt.preventDefault();
      clearError();
      setSpinner(true);

      fetch('/scrape', {
        method: 'POST',
        body: new FormData(form),
      })
        .then(function (resp) {
          return resp.text().then(function (text) {
            if (!resp.ok) {
              throw new Error(text || 'خطای ناشناخته');
            }
            return text;
          });
        })
        .then(function (html) {
          var tbody = qs('#job-table tbody');
          if (tbody) {
            tbody.insertAdjacentHTML('afterbegin', html);
          }
          form.reset();
          updateEstimate();
        })
        .catch(function (err) {
          showError(err.message || String(err));
        })
        .finally(function () {
          setSpinner(false);
        });
    });
  }

  // ---- job list polling ---------------------------------------------------

  function refreshJobs() {
    fetch('/jobs')
      .then(function (resp) {
        return resp.text();
      })
      .then(function (html) {
        var tbody = qs('#job-table tbody');
        if (tbody) {
          tbody.innerHTML = html;
        }
      })
      .catch(function () {
        // A transient network hiccup while polling shouldn't show an error
        // banner -- the next 10s tick will just try again.
      });
  }

  // ---- delete (event delegation so it also works for rows added later) ---

  document.addEventListener('click', function (evt) {
    var delBtn = evt.target.closest('[data-action="delete"]');
    if (delBtn) {
      var id = delBtn.getAttribute('data-id');
      if (!window.confirm('آیا از حذف این وظیفه مطمئن هستید؟')) {
        return;
      }

      fetch('/delete?id=' + encodeURIComponent(id), { method: 'DELETE' })
        .then(function (resp) {
          if (resp.ok) {
            var row = delBtn.closest('tr');
            if (row) {
              row.remove();
            }
          }
        });

      return;
    }

    var retryBtn = evt.target.closest('[data-action="retry"]');
    if (retryBtn) {
      var retryID = retryBtn.getAttribute('data-id');

      fetch('/retry?id=' + encodeURIComponent(retryID), { method: 'POST' })
        .then(function (resp) {
          return resp.text();
        })
        .then(function (html) {
          var row = retryBtn.closest('tr');
          if (row && html) {
            row.outerHTML = html;
          }
        });
    }
  });

  // ---- query / time estimate ----------------------------------------------

  function nonEmptyLines(text) {
    return text
      .split('\n')
      .map(function (l) { return l.trim(); })
      .filter(function (l) { return l.length > 0; });
  }

  function updateEstimate() {
    var cityEl = qs('#city');
    var categoryEl = qs('#category');
    var depthEl = qs('#depth');
    var box = qs('#query-estimate');

    if (!cityEl || !categoryEl || !box) {
      return;
    }

    var cities = nonEmptyLines(cityEl.value);
    var categories = nonEmptyLines(categoryEl.value);
    var depth = parseInt(depthEl && depthEl.value, 10) || 10;

    var count = cities.length * categories.length;

    if (count === 0) {
      box.textContent = 'ابتدا شهر و صنف را وارد کنید تا تخمین جستجو نمایش داده شود.';
      return;
    }

    var allowedSeconds = Math.max(60, Math.floor((count * 10 * depth) / 50) + 120);
    var minutes = Math.ceil(allowedSeconds / 60);

    var text = 'تعداد کوئری‌ها: ' + count + ' — زمان تقریبی: حدود ' + minutes + ' دقیقه';

    if (count > 50) {
      text += ' (تعداد زیاد است؛ بهتر است شهرها یا صنف‌ها را کاهش دهید)';
    }

    box.textContent = text;
  }

  function bindEstimate() {
    ['city', 'category', 'depth'].forEach(function (id) {
      var el = qs('#' + id);
      if (el) {
        el.addEventListener('input', updateEstimate);
      }
    });

    updateEstimate();
  }

  // ---- sponsor banner -----------------------------------------------------

  window.hideSponsor = function () {
    var sponsorSection = document.getElementById('sponsor-section');
    if (sponsorSection) {
      sponsorSection.style.display = 'none';
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    bindForm();
    bindEstimate();
    refreshJobs();
    setInterval(refreshJobs, 10000);
  });
})();
