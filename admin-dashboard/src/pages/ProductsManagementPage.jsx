/**
 * Product & Category Management Page
 *
 * Allows administrators to add, edit, activate/deactivate, and delete products,
 * update retail/wholesale prices and stock, set image URLs, and manage categories.
 */

import {
  Edit2,
  FolderPlus,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";

import AdminPopupModal from "../components/AdminPopupModal";
import { useAdminAuth } from "../context/AdminAuthContext";
import {
  isCloudinaryConfigured,
  uploadProductImageToCloudinary,
} from "../services/cloudinaryService";
import {
  addCategoryForAdmin,
  DEFAULT_PRODUCT_CATEGORIES,
  deleteCategoryForAdmin,
  deleteProductForAdmin,
  saveProductForAdmin,
  subscribeProductsAndCategories,
  toggleProductStatusForAdmin,
} from "../services/adminFirestoreService";

const EMPTY_PRODUCT_FORM = {
  name: "",
  category: DEFAULT_PRODUCT_CATEGORIES[0],
  price: "",
  wholesalePrice: "",
  stock: "",
  imageUrl: "",
  warranty: "1 Year Standard Warranty",
  description: "",
  isActive: true,
};

export function ProductsManagementPage() {
  const { adminUser } = useAdminAuth();

  const [productList, setProductList] = useState([]);
  const [categoryList, setCategoryList] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const formRef = useRef(null);
  const [editingProductId, setEditingProductId] = useState(null);
  const [formState, setFormState] = useState(EMPTY_PRODUCT_FORM);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageUploadMessage, setImageUploadMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [popupModal, setPopupModal] = useState(null);
  const [imagePreviewError, setImagePreviewError] = useState(false);

  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDesc, setNewCategoryDesc] = useState("");

  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = subscribeProductsAndCategories(
      ({ products, categories }) => {
        setProductList(products);
        setCategoryList(categories);
        setErrorMessage("");
        setIsLoading(false);
      },
      (error) => {
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load catalog."
        );
        setIsLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  async function handleImageFileSelected(event) {
    const selectedFile = event.target.files?.[0];
    event.target.value = "";
    if (!selectedFile) return;

    setErrorMessage("");
    setImageUploadMessage("");
    setIsUploadingImage(true);
    try {
      const uploadedResult = await uploadProductImageToCloudinary(selectedFile);
      setFormState((previous) => ({
        ...previous,
        imageUrl: uploadedResult.secureUrl,
      }));
      setImagePreviewError(false);
      setImageUploadMessage("Image uploaded to Cloudinary and linked to form.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Cloudinary upload failed."
      );
    } finally {
      setIsUploadingImage(false);
    }
  }

  const categoryOptions = useMemo(() => {
    const names = new Set([
      ...DEFAULT_PRODUCT_CATEGORIES,
      ...categoryList.map((c) => c.name).filter(Boolean),
    ]);
    if (formState.category) {
      names.add(formState.category);
    }
    return Array.from(names);
  }, [categoryList, formState.category]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return productList;
    return productList.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [productList, searchQuery]);

  function startEditProduct(product) {
    setErrorMessage("");
    setSuccessMessage("");
    setImageUploadMessage("");
    setImagePreviewError(false);
    setEditingProductId(product.id);
    setFormState({
      name: product.name ?? "",
      category: product.category || DEFAULT_PRODUCT_CATEGORIES[0],
      price: String(product.price ?? ""),
      wholesalePrice: String(product.wholesalePrice ?? ""),
      stock: String(product.stock ?? 0),
      imageUrl: product.imageUrl ?? "",
      warranty: product.warranty ?? "1 Year Standard Warranty",
      description: product.description ?? "",
      isActive: product.isActive !== false,
    });
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function resetForm() {
    setEditingProductId(null);
    setFormState(EMPTY_PRODUCT_FORM);
    setImageUploadMessage("");
    setImagePreviewError(false);
  }

  async function handleSaveProduct(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const parsedPrice = Number(formState.price);
    const parsedStock = Number(formState.stock);

    if (
      !formState.name.trim() ||
      formState.price === "" ||
      formState.stock === "" ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice < 0 ||
      !Number.isFinite(parsedStock) ||
      parsedStock < 0
    ) {
      const msg =
        "Product name, valid retail price, and valid stock are required.";
      setErrorMessage(msg);
      setPopupModal({
        visible: true,
        title: "Missing Required Fields",
        message: msg,
        variant: "error",
      });
      return;
    }

    const wasEditing = Boolean(editingProductId);
    const savedName = formState.name.trim();

    setIsSavingProduct(true);
    try {
      const wholesale =
        formState.wholesalePrice !== ""
          ? formState.wholesalePrice
          : String(Math.round(parsedPrice * 0.75));
      await saveProductForAdmin(
        { ...formState, wholesalePrice: wholesale },
        editingProductId,
        adminUser?.email
      );
      resetForm();
      const confirmationText = wasEditing
        ? `"${savedName}" has been updated successfully.`
        : `"${savedName}" has been added successfully.`;
      setSuccessMessage(confirmationText);
      setPopupModal({
        visible: true,
        title: wasEditing ? "Product Updated" : "Product Added",
        message: confirmationText,
        variant: "success",
      });
    } catch (error) {
      const errText =
        error instanceof Error ? error.message : "Could not save product.";
      setErrorMessage(errText);
      setPopupModal({
        visible: true,
        title: wasEditing ? "Update Failed" : "Save Failed",
        message: errText,
        variant: "error",
      });
    } finally {
      setIsSavingProduct(false);
    }
  }

  async function handleToggleActive(product) {
    try {
      const nextActive = !product.isActive;
      await toggleProductStatusForAdmin(
        product.id,
        nextActive,
        product.name,
        adminUser?.email
      );
      const msg = `"${product.name}" is now ${nextActive ? "Active" : "Inactive"}.`;
      setSuccessMessage(msg);
      setPopupModal({
        visible: true,
        title: "Product Status Updated",
        message: msg,
        variant: "success",
      });
    } catch (error) {
      const errText = error instanceof Error ? error.message : "Update failed.";
      setErrorMessage(errText);
      setPopupModal({
        visible: true,
        title: "Status Update Failed",
        message: errText,
        variant: "error",
      });
    }
  }

  async function handleDeleteProduct(product) {
    if (!window.confirm(`Delete "${product.name}" permanently from Firestore?`)) {
      return;
    }
    try {
      await deleteProductForAdmin(product.id, product.name, adminUser?.email);
      const msg = `"${product.name}" has been deleted from Firestore.`;
      setSuccessMessage(msg);
      setPopupModal({
        visible: true,
        title: "Product Deleted",
        message: msg,
        variant: "info",
      });
    } catch (error) {
      const errText = error instanceof Error ? error.message : "Delete failed.";
      setErrorMessage(errText);
      setPopupModal({
        visible: true,
        title: "Delete Failed",
        message: errText,
        variant: "error",
      });
    }
  }

  async function handleAddCategory(event) {
    event.preventDefault();
    const categoryName = newCategoryName.trim();
    if (!categoryName) {
      setPopupModal({
        visible: true,
        title: "Category Name Required",
        message: "Please enter a category name before adding.",
        variant: "error",
      });
      return;
    }
    try {
      await addCategoryForAdmin(
        categoryName,
        newCategoryDesc,
        adminUser?.email
      );
      setNewCategoryName("");
      setNewCategoryDesc("");
      const msg = `Category "${categoryName}" added successfully.`;
      setSuccessMessage(msg);
      setPopupModal({
        visible: true,
        title: "Category Added",
        message: msg,
        variant: "success",
      });
    } catch (error) {
      const errText =
        error instanceof Error ? error.message : "Could not add category.";
      setErrorMessage(errText);
      setPopupModal({
        visible: true,
        title: "Add Category Failed",
        message: errText,
        variant: "error",
      });
    }
  }

  async function handleDeleteCategory(cat) {
    try {
      await deleteCategoryForAdmin(cat.id, cat.name, adminUser?.email);
      const msg = `Category "${cat.name}" deleted.`;
      setSuccessMessage(msg);
      setPopupModal({
        visible: true,
        title: "Category Deleted",
        message: msg,
        variant: "info",
      });
    } catch (error) {
      const errText =
        error instanceof Error ? error.message : "Could not delete category.";
      setErrorMessage(errText);
      setPopupModal({
        visible: true,
        title: "Delete Category Failed",
        message: errText,
        variant: "error",
      });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#1F2937]">
          Product & Category Management
        </h2>
        <p className="text-sm text-gray-500">
          Manage retail pricing, wholesale dealer pricing, stock levels, and
          product image URLs
        </p>
      </div>

      {successMessage ? (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 font-medium">
          {successMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : null}

      {/* Add / Edit Product Form */}
      <form
        ref={formRef}
        onSubmit={handleSaveProduct}
        className={`bg-secondary rounded-xl border p-5 shadow-sm space-y-4 ${
          editingProductId
            ? "border-primary ring-2 ring-primary/15"
            : "border-gray-200"
        }`}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#1F2937] flex items-center gap-2">
            {editingProductId ? (
              <Edit2 size={18} className="text-primary" />
            ) : (
              <Plus size={18} className="text-primary" />
            )}
            <span>
              {editingProductId
                ? `Edit Product: ${formState.name || editingProductId}`
                : "Add New Product"}
            </span>
          </h3>
          {editingProductId ? (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-secondary-border bg-secondary-soft px-3 py-1.5 text-xs font-bold text-secondary-foreground transition-all duration-150 hover:bg-secondary-hover cursor-pointer">
              Cancel Edit
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Product Name *
            </label>
            <input
              type="text"
              value={formState.name}
              onChange={(e) =>
                setFormState({ ...formState, name: e.target.value })
              }
              placeholder="AquaPure Crest Pro 12L RO"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Category *
            </label>
            <select
              value={formState.category}
              onChange={(e) =>
                setFormState({ ...formState, category: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-sm">
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Warranty
            </label>
            <input
              type="text"
              value={formState.warranty}
              onChange={(e) =>
                setFormState({ ...formState, warranty: e.target.value })
              }
              placeholder="1 Year Standard Warranty"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Customer Retail Price (₹) *
            </label>
            <input
              type="number"
              min="0"
              value={formState.price}
              onChange={(e) =>
                setFormState({ ...formState, price: e.target.value })
              }
              placeholder="14999"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Dealer Wholesale Price (₹)
            </label>
            <input
              type="number"
              min="0"
              value={formState.wholesalePrice}
              onChange={(e) =>
                setFormState({ ...formState, wholesalePrice: e.target.value })
              }
              placeholder="Auto 75% if empty"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Available Stock *
            </label>
            <input
              type="number"
              min="0"
              value={formState.stock}
              onChange={(e) =>
                setFormState({ ...formState, stock: e.target.value })
              }
              placeholder="25"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Product Image (Cloudinary Upload or HTTPS URL)
            </label>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <label className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-secondary-border bg-secondary-soft px-3 py-2 text-xs font-bold text-secondary-foreground transition-all duration-150 hover:bg-secondary-hover cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {isUploadingImage ? "Uploading..." : "Upload to Cloudinary"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={isUploadingImage}
                  onChange={handleImageFileSelected}
                  className="hidden"
                />
              </label>

              {!isCloudinaryConfigured() ? (
                <span className="text-[11px] text-amber-700">
                  Set VITE_CLOUDINARY_CLOUD_NAME &amp; VITE_CLOUDINARY_UPLOAD_PRESET in admin-dashboard/.env
                </span>
              ) : null}
            </div>

            {imageUploadMessage ? (
              <p className="text-xs text-emerald-700 font-medium mb-1">
                {imageUploadMessage}
              </p>
            ) : null}

            <div className="flex items-center gap-2">
              {formState.imageUrl && !imagePreviewError ? (
                <img
                  src={formState.imageUrl}
                  alt="Product preview"
                  onError={() => setImagePreviewError(true)}
                  className="w-10 h-10 rounded-lg object-contain border border-gray-200 bg-white shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg border border-gray-200 bg-[#F5F8FA] flex items-center justify-center text-gray-400 shrink-0">
                  <ImageIcon className="w-4 h-4" />
                </div>
              )}

              <input
                type="text"
                value={formState.imageUrl}
                onChange={(e) => {
                  setImagePreviewError(false);
                  setFormState({ ...formState, imageUrl: e.target.value });
                }}
                placeholder="https://res.cloudinary.com/..."
                className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Description
            </label>
            <input
              type="text"
              value={formState.description}
              onChange={(e) =>
                setFormState({ ...formState, description: e.target.value })
              }
              placeholder="Multi-stage RO + UV + TDS controller..."
              className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={formState.isActive}
              onChange={(e) =>
                setFormState({ ...formState, isActive: e.target.checked })
              }
              className="rounded accent-primary"
            />
            <span>Active in Customer & Dealer Catalog</span>
          </label>

          <button
            type="submit"
            disabled={isSavingProduct || isUploadingImage}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-150 hover:bg-primary-hover active:scale-[0.98] disabled:opacity-60 disabled:pointer-events-none cursor-pointer">
            {isUploadingImage
              ? "Uploading Image..."
              : isSavingProduct
                ? "Saving..."
                : editingProductId
                  ? "Update Product"
                  : "Add Product"}
          </button>
        </div>
      </form>

      {/* Products Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#1F2937]">
            Products ({filteredProducts.length})
          </h3>
          <div className="flex items-center border border-gray-200 rounded-lg px-3 bg-[#F5F8FA] w-full sm:w-72">
            <Search size={15} className="text-gray-400 mr-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products..."
              className="w-full py-2 bg-transparent text-sm outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F5F8FA] text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Retail</th>
                <th className="px-4 py-3">Wholesale</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    Loading Firestore products...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    No matching products found.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-semibold text-gray-800">
                      <div className="flex items-center gap-2.5">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                            className="w-9 h-9 rounded-lg object-contain border border-gray-200 bg-white shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg border border-gray-200 bg-[#F5F8FA] flex items-center justify-center text-gray-400 shrink-0">
                            <ImageIcon className="w-4 h-4" />
                          </div>
                        )}
                        <span>{product.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {product.category}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      ₹{product.price.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-primary font-semibold">
                      ₹{product.wholesalePrice.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          product.stock > 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-600"
                        }`}>
                        {product.stock}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(product)}
                        className={`px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
                          product.isActive
                            ? "bg-secondary-soft text-primary border border-primary/20"
                            : "bg-gray-100 text-gray-500"
                        }`}>
                        {product.isActive ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        title="Edit product"
                        aria-label={`Edit ${product.name}`}
                        onClick={() => startEditProduct(product)}
                        className="inline-flex items-center p-1.5 rounded-lg text-primary hover:bg-secondary-soft transition-colors">
                        <Edit2 size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(product)}
                        className="inline-flex items-center p-1.5 rounded-lg text-red-600 hover:bg-red-50">
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Custom Categories Management */}
      <div className="bg-secondary rounded-xl border border-gray-200 p-5 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-[#1F2937] flex items-center gap-2">
          <FolderPlus size={18} className="text-primary" />
          <span>Manage Custom Categories</span>
        </h3>
        <form
          onSubmit={handleAddCategory}
          className="flex flex-wrap gap-3 items-center">
          <input
            type="text"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="Category name"
            className="px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-sm flex-1 min-w-[180px]"
          />
          <input
            type="text"
            value={newCategoryDesc}
            onChange={(e) => setNewCategoryDesc(e.target.value)}
            placeholder="Short description"
            className="px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-sm flex-1 min-w-[220px]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-150 hover:bg-primary-hover active:scale-[0.98] cursor-pointer">
            Add Category
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {categoryList.map((cat) => (
            <span
              key={cat.id}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary-soft text-primary text-xs font-semibold">
              {cat.name}
              <button
                type="button"
                onClick={() => handleDeleteCategory(cat)}
                className="text-red-500 hover:text-red-700 font-bold">
                ×
              </button>
            </span>
          ))}
        </div>
      </div>

      <AdminPopupModal popup={popupModal} onClose={() => setPopupModal(null)} />
    </div>
  );
}
