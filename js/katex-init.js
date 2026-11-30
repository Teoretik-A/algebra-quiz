/* KaTeX: типографика формул \( ... \) и \[ ... \] на страницах курса.
   Скрипт с defer: выполняется после того, как quiz.js отрисовал задачи,
   поэтому MathInElement видит весь DOM. Кириллицу в формулах не использовать
   (выносить обычным текстом), сырые < > экранировать как &lt; &gt;. */
(function () {
  'use strict';
  if (!window.renderMathInElement) return;
  window.renderMathInElement(document.body, {
    delimiters: [
      { left: '\\(', right: '\\)', display: false },
      { left: '\\[', right: '\\]', display: true }
    ],
    throwOnError: false,
    strict: false,
    ignoredClasses: []
  });
})();
