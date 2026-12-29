(function () {
  var group = document.querySelector('.cx-nav');
  var toggle = group && group.querySelector('.cx-nav-toggle');
  if (!toggle) return;

  function setOpen(open) {
    group.classList.toggle('is-open', open);
    group.classList.toggle('is-dismissed', !open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  toggle.addEventListener('click', function () {
    setOpen(!group.classList.contains('is-open'));
  });
  group.addEventListener('mouseenter', function () {
    group.classList.remove('is-dismissed');
  });
  group.addEventListener('focusout', function (e) {
    if (e.relatedTarget && !group.contains(e.relatedTarget)) setOpen(false);
  });
  document.addEventListener('click', function (e) {
    if (!group.contains(e.target) && group.classList.contains('is-open')) setOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var inside = group.contains(document.activeElement);
    if (inside && toggle.offsetParent) toggle.focus();
    setOpen(false);
  });
})();
