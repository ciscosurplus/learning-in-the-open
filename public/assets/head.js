/* Set before the first paint, as a file so the Content-Security-Policy needs no inline script.
   The hero's words wait for motion.js instead of flashing (the 700ms mark fades them in if it is
   late), and the moments' guard shows every finished state after 2.5 s if a module never loads. */
(function () {
  var html = document.documentElement;
  html.classList.add('m-enter');
  setTimeout(function () { html.classList.add('m-enter-done'); }, 700);
  if (html.hasAttribute('data-has-moments')) {
    html.classList.add('mo-js');
    setTimeout(function () { html.classList.add('mo-safe'); }, 2500);
  }
})();
