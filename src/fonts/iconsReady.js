// The icon font is a few hundred KB to a few MB. Until it is in, icons stay blank (see .icons-pending in
// index.css) instead of printing their names. After 4 s they show anyway, so a failed download never hides them.
const root = document.documentElement;
const done = () => root.classList.remove("icons-pending");

if (document.fonts?.load) {
  Promise.race([
    document.fonts.load('20px "Material Symbols Outlined"', "home"),
    new Promise((resolve) => setTimeout(resolve, 4000)),
  ]).then(done, done);
} else {
  done();
}
