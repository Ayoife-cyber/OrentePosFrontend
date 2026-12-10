import { useCallback, useEffect, useState } from 'react';
import {
  FolderPlus,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  createCategory,
  deleteCategory,
  getCategories,
  seedDefaultCategories,
  updateCategory,
} from '../services/categoryService.js';
import { createProduct, deleteProduct, getProducts, updateProduct } from '../services/productService.js';
import { getErrorMessage } from '../services/api.js';
import { formatMoney } from '../utils/format.js';
import { compressImageFile } from '../utils/image.js';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import FormField from '../components/FormField.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Spinner from '../components/Spinner.jsx';

const EMPTY_PRODUCT = {
  name: '',
  description: '',
  category: '',
  price: '',
  image: '',
  allowPriceOverride: false,
  isAvailable: true,
};

const EMPTY_CATEGORY = {
  name: '',
  description: '',
  sortOrder: 0,
  isActive: true,
};

export default function Menu() {
  const { business } = useAuth();
  const toast = useToast();
  const currency = business?.currency || '₦';

  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Product modal
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState(null);
  const [prodForm, setProdForm] = useState(EMPTY_PRODUCT);
  const [savingProd, setSavingProd] = useState(false);

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catForm, setCatForm] = useState(EMPTY_CATEGORY);
  const [savingCat, setSavingCat] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, prods] = await Promise.all([getCategories(), getProducts()]);
      setCategories(cats);
      setProducts(prods);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredProducts = products.filter((p) => {
    if (categoryFilter && String(p.category?._id || p.category) !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.category?.name || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  // --- Product handlers ---
  const openAddProduct = () => {
    if (!categories.length) {
      toast.info('Create at least one category first before adding products.');
      setTab('categories');
      return;
    }
    setEditingProd(null);
    setProdForm({ ...EMPTY_PRODUCT, category: categories[0]?._id || '' });
    setProdModalOpen(true);
  };

  const openEditProduct = (prod) => {
    setEditingProd(prod);
    setProdForm({
      name: prod.name,
      description: prod.description || '',
      category: prod.category?._id || prod.category || '',
      price: String(prod.price),
      image: prod.image || '',
      allowPriceOverride: Boolean(prod.allowPriceOverride),
      isAvailable: prod.isAvailable !== false,
    });
    setProdModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, { maxWidth: 600, maxHeight: 600, quality: 0.8 });
      setProdForm((f) => ({ ...f, image: dataUrl }));
      toast.success('Image ready.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      e.target.value = '';
    }
  };

  const saveProduct = async (e) => {
    e.preventDefault();
    setSavingProd(true);
    try {
      const payload = {
        name: prodForm.name.trim(),
        description: prodForm.description.trim(),
        category: prodForm.category,
        price: Number(prodForm.price) || 0,
        image: prodForm.image.trim(),
        allowPriceOverride: Boolean(prodForm.allowPriceOverride),
        isAvailable: prodForm.isAvailable,
      };
      if (editingProd) {
        await updateProduct(editingProd._id, payload);
        toast.success('Product updated.');
      } else {
        await createProduct(payload);
        toast.success('Product added to menu.');
      }
      setProdModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingProd(false);
    }
  };

  const toggleProductAvailability = async (prod) => {
    try {
      const updated = await updateProduct(prod._id, { isAvailable: !prod.isAvailable });
      setProducts((prev) => prev.map((p) => (p._id === prod._id ? updated : p)));
      toast.success(`${updated.name} is now ${updated.isAvailable ? 'available' : 'unavailable'}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  // --- Category handlers ---
  const openAddCategory = () => {
    setEditingCat(null);
    setCatForm({ ...EMPTY_CATEGORY, sortOrder: categories.length + 1 });
    setCatModalOpen(true);
  };

  const openEditCategory = (cat) => {
    setEditingCat(cat);
    setCatForm({
      name: cat.name,
      description: cat.description || '',
      sortOrder: cat.sortOrder || 0,
      isActive: cat.isActive !== false,
    });
    setCatModalOpen(true);
  };

  const saveCategory = async (e) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      const payload = {
        name: catForm.name.trim(),
        description: catForm.description.trim(),
        sortOrder: Number(catForm.sortOrder) || 0,
        isActive: catForm.isActive,
      };
      if (editingCat) {
        await updateCategory(editingCat._id, payload);
        toast.success('Category updated.');
      } else {
        await createCategory(payload);
        toast.success('Category created.');
      }
      setCatModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingCat(false);
    }
  };

  const handleSeedCategories = async () => {
    setSeeding(true);
    try {
      const res = await seedDefaultCategories();
      toast.success(
        res.createdCount > 0
          ? `Added ${res.createdCount} restaurant categories.`
          : 'Default categories already exist.'
      );
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'product') {
        await deleteProduct(deleteTarget.item._id);
        toast.success('Product deleted.');
      } else {
        await deleteCategory(deleteTarget.item._id);
        toast.success('Category deleted.');
      }
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Products & Menu</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Manage food, drinks, lounge items, and custom menu categories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'categories' && (
            <button
              type="button"
              onClick={handleSeedCategories}
              disabled={seeding}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {seeding ? <Spinner size={15} /> : <Sparkles size={16} className="text-amber" />}
              Add Default Categories
            </button>
          )}
          <button
            type="button"
            onClick={tab === 'products' ? openAddProduct : openAddCategory}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-amber px-4 text-sm font-semibold text-ink transition-colors hover:bg-amber-deep hover:text-white"
          >
            {tab === 'products' ? <Plus size={17} /> : <FolderPlus size={17} />}
            {tab === 'products' ? 'Add Product' : 'Add Category'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setTab('products')}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'products'
              ? 'bg-ink text-white dark:bg-amber dark:text-ink'
              : 'text-slate-600 hover:text-ink dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <UtensilsCrossed size={16} />
          Products ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('categories')}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'categories'
              ? 'bg-ink text-white dark:bg-amber dark:text-ink'
              : 'text-slate-600 hover:text-ink dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Tag size={16} />
          Categories ({categories.length})
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Spinner size={28} className="text-amber" />
        </div>
      ) : tab === 'products' ? (
        <div className="space-y-4">
          {/* Search + Category filter */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products by name, description, or category…"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-sm focus:border-amber focus:outline-none sm:w-56 dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {!filteredProducts.length ? (
            <EmptyState
              icon={UtensilsCrossed}
              title={products.length ? 'No matching products' : 'No menu items yet'}
              description={
                products.length
                  ? 'Try adjusting your search or category filter.'
                  : 'Add dishes, drinks, and lounge services so cashiers can ring up orders.'
              }
              action={
                !products.length && (
                  <button
                    type="button"
                    onClick={openAddProduct}
                    className="inline-flex items-center gap-2 rounded-xl bg-amber px-4 py-2.5 text-sm font-semibold text-ink hover:bg-amber-deep hover:text-white"
                  >
                    <Plus size={16} />
                    Add first product
                  </button>
                )
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map((prod) => (
                <article
                  key={prod._id}
                  className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition-opacity dark:bg-slate-900 ${
                    prod.isAvailable
                      ? 'border-slate-200/80 dark:border-slate-800'
                      : 'border-slate-200/60 opacity-65 dark:border-slate-800'
                  }`}
                >
                  <div className="relative h-36 bg-slate-100 dark:bg-slate-800">
                    {prod.image ? (
                      <img src={prod.image} alt={prod.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-slate-400">
                        <ImageIcon size={28} />
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-ink/80 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs">
                      {prod.category?.name || 'Uncategorized'}
                    </span>
                    {prod.allowPriceOverride && (
                      <span className="absolute top-2.5 right-2.5 rounded-full bg-amber px-2.5 py-0.5 text-[11px] font-bold text-ink shadow-xs">
                        Open Price
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold leading-snug">{prod.name}</h3>
                      <span className="shrink-0 font-bold text-amber-deep dark:text-amber">
                        {prod.allowPriceOverride && prod.price === 0 ? 'Variable' : formatMoney(prod.price, currency)}
                      </span>
                    </div>
                    {prod.description && (
                      <p className="mt-1 mb-3 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{prod.description}</p>
                    )}

                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => toggleProductAvailability(prod)}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                          prod.isAvailable
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-600 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {prod.isAvailable ? 'Available' : 'Unavailable'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditProduct(prod)}
                          aria-label={`Edit ${prod.name}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-ink dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ type: 'product', item: prod })}
                          aria-label={`Delete ${prod.name}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : !categories.length ? (
        <EmptyState
          icon={Tag}
          title="No categories yet"
          description="Organize your menu into Main Meals, Small Chops, Cocktails, Wines, and more."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={handleSeedCategories}
                disabled={seeding}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
              >
                <Sparkles size={16} className="text-amber" />
                Add Default Categories
              </button>
              <button
                type="button"
                onClick={openAddCategory}
                className="inline-flex items-center gap-2 rounded-xl bg-amber px-4 py-2.5 text-sm font-semibold text-ink hover:bg-amber-deep hover:text-white"
              >
                <FolderPlus size={16} />
                Create Custom Category
              </button>
            </div>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Description</th>
                  <th className="px-4 py-3 font-semibold">Products</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {categories.map((cat) => (
                  <tr key={cat._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-semibold">{cat.name}</td>
                    <td className="px-4 py-3.5 text-slate-500 dark:text-slate-400">{cat.description || '—'}</td>
                    <td className="px-4 py-3.5 font-medium">{cat.productCount || 0}</td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          cat.isActive
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {cat.isActive ? 'Active' : 'Hidden'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditCategory(cat)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-ink dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ type: 'category', item: cat })}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Product Modal */}
      <Modal
        open={prodModalOpen}
        onClose={() => setProdModalOpen(false)}
        title={editingProd ? 'Edit Product' : 'Add Product'}
        subtitle="Past sales automatically keep their original item name and price."
      >
        <form id="product-form" onSubmit={saveProduct} className="space-y-4">
          <FormField
            label="Product name"
            id="prod-name"
            placeholder="e.g. Grilled Catfish & Chips"
            value={prodForm.name}
            onChange={(e) => setProdForm((f) => ({ ...f, name: e.target.value }))}
            required
            autoFocus
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Category"
              id="prod-category"
              as="select"
              value={prodForm.category}
              onChange={(e) => setProdForm((f) => ({ ...f, category: e.target.value }))}
              required
            >
              <option value="">Select category…</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </FormField>

            <FormField
              label={prodForm.allowPriceOverride ? `Default price (${currency}, optional)` : `Price (${currency})`}
              id="prod-price"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={prodForm.price}
              onChange={(e) => setProdForm((f) => ({ ...f, price: e.target.value }))}
              required={!prodForm.allowPriceOverride}
            />
          </div>

          <FormField
            label="Description (optional)"
            id="prod-desc"
            as="textarea"
            placeholder="Short menu description or serving note"
            value={prodForm.description}
            onChange={(e) => setProdForm((f) => ({ ...f, description: e.target.value }))}
          />

          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Product image (optional)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {prodForm.image ? (
                <img
                  src={prodForm.image}
                  alt="Preview"
                  className="h-16 w-16 rounded-xl border border-slate-200 object-cover dark:border-slate-700"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-slate-300 text-slate-400 dark:border-slate-700">
                  <ImageIcon size={20} />
                </div>
              )}
              <div className="flex flex-1 flex-col gap-2 sm:flex-row">
                <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700">
                  <Upload size={15} />
                  Upload image
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
                {prodForm.image && (
                  <button
                    type="button"
                    onClick={() => setProdForm((f) => ({ ...f, image: '' }))}
                    className="h-10 rounded-xl border border-red-200 px-3 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <input
              type="url"
              placeholder="Or paste an image URL (https://…)"
              value={prodForm.image.startsWith('data:') ? '' : prodForm.image}
              onChange={(e) => setProdForm((f) => ({ ...f, image: e.target.value }))}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
            <label className="flex items-start gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={prodForm.allowPriceOverride}
                onChange={(e) => setProdForm((f) => ({ ...f, allowPriceOverride: e.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded accent-amber"
              />
              <span>
                Allow cashier to enter custom price at checkout (Variable / Open Price)
                <span className="mt-0.5 block text-xs font-normal text-slate-500 dark:text-slate-400">
                  Enable for items priced per buyer&apos;s request (e.g. Grilled Fish, Suya, Custom Platter). Leave price
                  at 0 or set a default starting price.
                </span>
              </span>
            </label>

            <label className="flex items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={prodForm.isAvailable}
                onChange={(e) => setProdForm((f) => ({ ...f, isAvailable: e.target.checked }))}
                className="h-4 w-4 rounded accent-amber"
              />
              Available on POS checkout
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setProdModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProd}
              className="inline-flex items-center gap-2 rounded-xl bg-amber px-4 py-2 text-sm font-semibold text-ink hover:bg-amber-deep hover:text-white disabled:opacity-60"
            >
              {savingProd && <Spinner size={15} />}
              {editingProd ? 'Save changes' : 'Add product'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? 'Edit Category' : 'Add Category'}
        size="sm"
      >
        <form onSubmit={saveCategory} className="space-y-4">
          <FormField
            label="Category name"
            id="cat-name"
            placeholder="e.g. Cocktails"
            value={catForm.name}
            onChange={(e) => setCatForm((f) => ({ ...f, name: e.target.value }))}
            required
            autoFocus
          />
          <FormField
            label="Description (optional)"
            id="cat-desc"
            as="textarea"
            value={catForm.description}
            onChange={(e) => setCatForm((f) => ({ ...f, description: e.target.value }))}
          />
          <FormField
            label="Display order"
            id="cat-order"
            type="number"
            value={catForm.sortOrder}
            onChange={(e) => setCatForm((f) => ({ ...f, sortOrder: e.target.value }))}
          />
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={catForm.isActive}
              onChange={(e) => setCatForm((f) => ({ ...f, isActive: e.target.checked }))}
              className="h-4 w-4 rounded accent-amber"
            />
            Active (visible on POS checkout)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCatModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingCat}
              className="inline-flex items-center gap-2 rounded-xl bg-amber px-4 py-2 text-sm font-semibold text-ink hover:bg-amber-deep hover:text-white disabled:opacity-60"
            >
              {savingCat && <Spinner size={15} />}
              {editingCat ? 'Save changes' : 'Create category'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        danger
        title={`Delete ${deleteTarget?.type === 'product' ? 'Product' : 'Category'}?`}
        message={
          deleteTarget?.type === 'product'
            ? `Delete "${deleteTarget?.item?.name}" from the active menu? Historical receipts and sales records will remain intact.`
            : `Delete category "${deleteTarget?.item?.name}"? Categories still linked to products cannot be deleted.`
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
