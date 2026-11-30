(function () {
  'use strict';

  var view = document.getElementById('view');

  function announce() {
    window.parent.postMessage({ type: 'devtools-html-preview-ready' }, '*');
  }

  window.addEventListener('message', function (event) {
    if (event.source !== window.parent) return;
    var data = event.data;
    if (!data) return;
    if (data.type === 'devtools-html-preview-ping') {
      announce();
      return;
    }
    if (data.type !== 'devtools-html-preview') return;
    view.srcdoc = typeof data.html === 'string' ? data.html : '';
  });

  announce();
})();
