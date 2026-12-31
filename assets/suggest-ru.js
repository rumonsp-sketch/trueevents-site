(function () {
  var gate = document.querySelector("[data-yandex-form]");
  if (!gate) return;
  var src = gate.getAttribute("data-yandex-form") || "";
  if (src.indexOf("https://forms.yandex.ru/") !== 0) return;
  var link = gate.querySelector("a.btn");
  if (!link) return;
  link.addEventListener("click", function (event) {
    event.preventDefault();
    var iframe = document.createElement("iframe");
    iframe.className = "yandex-form";
    iframe.title = link.textContent || "Yandex Form";
    iframe.src = src;
    iframe.width = "100%";
    iframe.height = "720";
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    var note = gate.querySelector(".hint");
    gate.replaceChildren(iframe);
    if (note) gate.appendChild(note);
  });
})();
