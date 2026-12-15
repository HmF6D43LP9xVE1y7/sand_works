const brushSizeLabel = document.querySelector("label[for=brush-size]");
const brushSizeSlider = document.querySelector("#brush-size");
const clearBtn = document.querySelector("#clear-btn");

window.addEventListener("load", () => {
  brushSizeLabel.textContent = 3;
  brushSizeSlider.value = 3;
});

brushSizeSlider.addEventListener("input", (event) => {
  brushSizeLabel.innerHTML = event.target.value;
  brushSize = event.target.value;
});

clearBtn.addEventListener("click", () => {
  clearGrid();
});