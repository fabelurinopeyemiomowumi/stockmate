const STORAGE_KEY = "stockmate.products.v1";
const LOW_STOCK_THRESHOLD = 5;
const DEFAULT_CATEGORIES = [
  "Electronics",
  "Clothing",
  "Food & Beverage",
  "Home & Kitchen",
  "Health & Beauty",
  "Stationery",
  "Other"
];

const elements = {
  form: document.getElementById("product-form"),
  formCard: document.getElementById("form-card"),
  formTitle: document.getElementById("form-title"),
  name: document.getElementById("product-name"),
  category: document.getElementById("product-category"),
  quantity: document.getElementById("product-quantity"),
  price: document.getElementById("product-price"),
  formError: document.getElementById("form-error"),
  submitBtn: document.getElementById("submit-btn"),
  cancelBtn: document.getElementById("cancel-btn"),
  searchInput: document.getElementById("search-input"),
  categoryFilter: document.getElementById("category-filter"),
  categorySuggestions: document.getElementById("category-options"),
  tableWrap: document.getElementById("table-wrap"),
  inventoryBody: document.getElementById("inventory-body"),
  inventoryMeta: document.getElementById("inventory-meta"),
  emptyState: document.getElementById("empty-state"),
  emptyTitle: document.getElementById("empty-title"),
  emptyText: document.getElementById("empty-text"),
  statProducts: document.getElementById("stat-products"),
  statQuantity: document.getElementById("stat-quantity"),
  statValue: document.getElementById("stat-value"),
  toast: document.getElementById("toast")
};

let products = loadProducts();
let editingId = null;
let toastTimer = null;

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return "p-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

function toNonNegativeNumber(value, integer) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return 0;
  return integer ? Math.floor(number) : number;
}

function loadProducts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((item) => item && typeof item.name === "string" && typeof item.category === "string")
      .map((item) => ({
        id: typeof item.id === "string" && item.id ? item.id : createId(),
        name: String(item.name).trim(),
        category: String(item.category).trim(),
        quantity: toNonNegativeNumber(item.quantity, true),
        price: toNonNegativeNumber(item.price, false)
      }))
      .filter((item) => item.name && item.category);
  } catch (error) {
    return [];
  }
}

function persist(nextProducts) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextProducts));
    return true;
  } catch (error) {
    showToast("Unable to save changes in this browser.");
    return false;
  }
}

function formatCurrency(value) {
  return "₦" + Number(value).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatNumber(value) {
  return Number(value).toLocaleString("en-NG");
}

function render() {
  updateStats();
  updateCategoryFilter();
  updateCategorySuggestions();
  renderTable();
}

function updateStats() {
  const totalQuantity = products.reduce((sum, product) => sum + product.quantity, 0);
  const totalValue = products.reduce((sum, product) => sum + product.quantity * product.price, 0);

  elements.statProducts.textContent = formatNumber(products.length);
  elements.statQuantity.textContent = formatNumber(totalQuantity);
  elements.statValue.textContent = formatCurrency(totalValue);
}

function createOption(value, label) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  return option;
}

function getCategories() {
  return [...new Set(products.map((product) => product.category))].sort((a, b) => a.localeCompare(b));
}

function updateCategoryFilter() {
  const current = elements.categoryFilter.value;
  const categories = getCategories();
  const options = [createOption("", "All categories")];

  categories.forEach((category) => {
    options.push(createOption(category, category));
  });

  elements.categoryFilter.replaceChildren(...options);
  elements.categoryFilter.value = categories.includes(current) ? current : "";
}

function updateCategorySuggestions() {
  const categories = [...new Set([...DEFAULT_CATEGORIES, ...getCategories()])].sort((a, b) =>
    a.localeCompare(b)
  );

  const options = categories.map((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    return option;
  });

  elements.categorySuggestions.replaceChildren(...options);
}

function getVisibleProducts() {
  const query = elements.searchInput.value.trim().toLowerCase();
  const category = elements.categoryFilter.value;

  return products.filter((product) => {
    const matchesSearch = !query || product.name.toLowerCase().includes(query);
    const matchesCategory = !category || product.category === category;
    return matchesSearch && matchesCategory;
  });
}

function renderTable() {
  const visible = getVisibleProducts();
  elements.inventoryBody.replaceChildren(...visible.map(buildRow));

  const isEmpty = visible.length === 0;
  elements.tableWrap.hidden = isEmpty;
  elements.emptyState.hidden = !isEmpty;

  if (isEmpty) {
    if (products.length === 0) {
      elements.emptyTitle.textContent = "Your inventory is empty";
      elements.emptyText.textContent =
        "Add your first product with the form to start tracking your stock.";
      elements.inventoryMeta.textContent = "No products yet";
    } else {
      elements.emptyTitle.textContent = "No products found";
      elements.emptyText.textContent = "Try a different product name or category filter.";
      elements.inventoryMeta.textContent = "0 of " + formatNumber(products.length) + " products shown";
    }
  } else {
    const filtersActive =
      elements.searchInput.value.trim() !== "" || elements.categoryFilter.value !== "";
    elements.inventoryMeta.textContent = filtersActive
      ? "Showing " + formatNumber(visible.length) + " of " + formatNumber(products.length) + " products"
      : formatNumber(products.length) + (products.length === 1 ? " product in inventory" : " products in inventory");
  }
}

function buildCell(label, value, className) {
  const cell = document.createElement("td");
  cell.dataset.label = label;
  if (className) cell.className = className;
  cell.textContent = value;
  return cell;
}

function buildRow(product) {
  const row = document.createElement("tr");
  const isLowStock = product.quantity <= LOW_STOCK_THRESHOLD;
  if (isLowStock) row.classList.add("low-stock-row");

  row.appendChild(buildCell("Product", product.name, "cell-name"));

  const categoryCell = document.createElement("td");
  categoryCell.dataset.label = "Category";
  const categoryPill = document.createElement("span");
  categoryPill.className = "category-pill";
  categoryPill.textContent = product.category;
  categoryCell.appendChild(categoryPill);
  row.appendChild(categoryCell);

  row.appendChild(buildCell("Quantity", formatNumber(product.quantity), "num"));
  row.appendChild(buildCell("Unit price", formatCurrency(product.price), "num"));
  row.appendChild(buildCell("Total", formatCurrency(product.quantity * product.price), "num cell-total"));

  const statusCell = document.createElement("td");
  statusCell.dataset.label = "Status";
  const badge = document.createElement("span");
  badge.className = "badge " + (isLowStock ? "badge-warning" : "badge-success");
  badge.textContent = isLowStock ? "Low stock" : "In stock";
  if (isLowStock) {
    badge.title = "Only " + formatNumber(product.quantity) + " left in stock.";
  }
  statusCell.appendChild(badge);
  row.appendChild(statusCell);

  const actionsCell = document.createElement("td");
  actionsCell.dataset.label = "Actions";
  actionsCell.className = "actions-cell";

  const actions = document.createElement("div");
  actions.className = "actions";

  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.className = "btn btn-small btn-soft";
  editButton.textContent = "Edit";
  editButton.setAttribute("aria-label", "Edit " + product.name);
  editButton.addEventListener("click", () => startEditing(product.id));

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "btn btn-small btn-danger-ghost";
  deleteButton.textContent = "Delete";
  deleteButton.setAttribute("aria-label", "Delete " + product.name);
  deleteButton.addEventListener("click", () => removeProduct(product.id));

  actions.append(editButton, deleteButton);
  actionsCell.appendChild(actions);
  row.appendChild(actionsCell);

  return row;
}

function showFormError(message) {
  elements.formError.textContent = message;
  elements.formError.hidden = false;
}

function clearFormError() {
  elements.formError.textContent = "";
  elements.formError.hidden = true;
}

function resetForm() {
  elements.form.reset();
  editingId = null;
  elements.formTitle.textContent = "Add product";
  elements.submitBtn.textContent = "Add product";
  elements.cancelBtn.hidden = true;
  elements.formCard.classList.remove("is-editing");
  clearFormError();
}

function startEditing(id) {
  const product = products.find((item) => item.id === id);
  if (!product) return;

  editingId = id;
  elements.name.value = product.name;
  elements.category.value = product.category;
  elements.quantity.value = String(product.quantity);
  elements.price.value = String(product.price);
  elements.formTitle.textContent = "Edit product";
  elements.submitBtn.textContent = "Save changes";
  elements.cancelBtn.hidden = false;
  elements.formCard.classList.add("is-editing");
  clearFormError();
  elements.formCard.scrollIntoView({ behavior: "smooth", block: "start" });
  elements.name.focus({ preventScroll: true });
}

function handleSubmit(event) {
  event.preventDefault();

  const name = elements.name.value.trim();
  const category = elements.category.value.trim();
  const quantityValue = elements.quantity.value.trim();
  const priceValue = elements.price.value.trim();
  const quantity = Number(quantityValue);
  const price = Number(priceValue);

  if (!name) {
    showFormError("Please enter a product name.");
    elements.name.focus();
    return;
  }

  if (!category) {
    showFormError("Please enter a category.");
    elements.category.focus();
    return;
  }

  if (quantityValue === "" || !Number.isInteger(quantity) || quantity < 0) {
    showFormError("Quantity must be a whole number of 0 or more.");
    elements.quantity.focus();
    return;
  }

  if (priceValue === "" || !Number.isFinite(price) || price < 0) {
    showFormError("Unit price must be 0 or more.");
    elements.price.focus();
    return;
  }

  clearFormError();

  const editingIndex = editingId ? products.findIndex((product) => product.id === editingId) : -1;
  let nextProducts;
  let message;

  if (editingIndex !== -1) {
    nextProducts = products.map((product) =>
      product.id === editingId ? { ...product, name, category, quantity, price } : product
    );
    message = '"' + name + '" updated successfully.';
  } else {
    nextProducts = [...products, { id: createId(), name, category, quantity, price }];
    message = '"' + name + '" added to inventory.';
  }

  if (!persist(nextProducts)) return;

  products = nextProducts;
  resetForm();
  render();
  showToast(message);
  elements.name.focus({ preventScroll: true });
}

function removeProduct(id) {
  const product = products.find((item) => item.id === id);
  if (!product) return;

  const confirmed = window.confirm('Delete "' + product.name + '"? This action cannot be undone.');
  if (!confirmed) return;

  const nextProducts = products.filter((item) => item.id !== id);
  if (!persist(nextProducts)) return;

  products = nextProducts;
  if (editingId === id) resetForm();
  render();
  showToast('"' + product.name + '" deleted.');
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    elements.toast.classList.remove("show");
  }, 2600);
}

elements.form.addEventListener("submit", handleSubmit);
elements.form.addEventListener("input", clearFormError);
elements.cancelBtn.addEventListener("click", () => {
  resetForm();
  elements.name.focus();
});
elements.searchInput.addEventListener("input", renderTable);
elements.categoryFilter.addEventListener("change", renderTable);

render();
