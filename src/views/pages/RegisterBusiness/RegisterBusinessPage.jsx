import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  MapPin,
  Plus,
  Search,
  Tag,
  Trash2,
  Upload
} from 'lucide-react';
import { AIController } from '../../../controllers/AIController';
import { CategoryController } from '../../../controllers/CategoryController';
import { CompanyController } from '../../../controllers/CompanyController';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import {
  BUSINESS_TYPES,
  DEFAULT_TIMINGS,
  TN_CITIES
} from '../../../utils/constants';
import { formatTime12h } from '../../../utils/timeHelper';
import { validateImageUpload } from '../../../utils/validationHelper';
import { StatusBadge } from '../../components/common/Badge';
import { KeywordTierEditor } from '../../components/forms/KeywordTierEditor';
import './RegisterBusinessPage.css';

const STEPS = [
  { num: 1, label: 'Business Info' },
  { num: 2, label: 'Address, Map & Contact' },
  { num: 3, label: 'Products, Certs & Timings' },
  { num: 4, label: 'Review & Submit' }
];

const INITIAL_STATE = {
  company: {
    name: '',
    shortProfile: '',
    description: '',
    yearEstablished: '',
    businessType: 'Manufacturer',
    employeeCount: '',
    website: '',
    email: '',
    phone: '',
    whatsapp: ''
  },
  address: {
    addressLine: '',
    area: '',
    city: 'Peelamedu',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '',
    latitude: '',
    longitude: '',
    mapUrl: ''
  },
  contactPerson: {
    name: '',
    designation: '',
    phone: '',
    email: ''
  },
  categories: [],
  subcategories: [],
  products: [
    {
      id: 'tmp-p-1',
      type: 'Product',
      name: '',
      description: '',
      priceRange: '',
      moq: '',
      imageUrl: ''
    }
  ],
  images: {
    logoUrl: '',
    coverUrl: '',
    officeImages: [],
    galleryImages: []
  },
  certifications: [
    {
      id: 'tmp-c-1',
      name: '',
      certificateNumber: '',
      issuingAuthority: '',
      issueDate: '',
    expiryDate: '',
      imageUrl: ''
    }
  ],
  keywords: {
    primary: [],
    secondary: [],
    third: []
  },
  timings: DEFAULT_TIMINGS.map((t) => ({ ...t }))
};

export function RegisterBusinessPage() {
  useSEO(
    'Add Business Listing — Tamil Nadu Directory',
    'Enter company details, address, contact person, products, certifications, location map, and office timings.'
  );

  const { user, authLoading, isLiveBackend } = useAuth();
  const location = useLocation();
  const prefill = location.state?.prefill || null;
  const isStaffOrAdmin = ['admin', 'staff'].includes(user?.role);
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState(() => {
    if (!prefill) return INITIAL_STATE;
    return {
      ...INITIAL_STATE,
      company: {
        ...INITIAL_STATE.company,
        name: prefill.companyName || '',
        businessType: prefill.businessType || 'Manufacturer',
        phone: prefill.mobile || ''
      },
      address: {
        ...INITIAL_STATE.address,
        city: prefill.city || 'Peelamedu'
      },
      contactPerson: {
        ...INITIAL_STATE.contactPerson,
        name: prefill.contactName || '',
        phone: prefill.mobile || ''
      }
    };
  });
  const [allCategories, setAllCategories] = useState([]);
  const [catFilter, setCatFilter] = useState('');
  const [customCatName, setCustomCatName] = useState('');
  const [customSubcatName, setCustomSubcatName] = useState('');
  const [addingCat, setAddingCat] = useState(false);
  const [publishImmediately, setPublishImmediately] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [createdCompany, setCreatedCompany] = useState(null);
  const [catError, setCatError] = useState('');
  const submitLockRef = useRef(false);

  useEffect(() => {
    CategoryController.loadCategories()
      .then((cats) => {
        const list = cats || [];
        setAllCategories(list);
        if (prefill?.category && list.length > 0) {
          const match = list.find(
            (c) => String(c.name || '').toLowerCase() === String(prefill.category).toLowerCase()
          );
          if (match) {
            setFormData((prev) =>
              prev.categories.length > 0 ? prev : { ...prev, categories: [match.id] }
            );
          }
        }
      })
      .catch((err) => setCatError(err?.message || 'Unable to load directory categories from Supabase.'));
  }, []);

  const updateNested = (section, field, value) => {
    setFormData((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value
      }
    }));
  };

  const handleFilePreview = (file, callback) => {
    if (!file) return;
    const validation = validateImageUpload(file);
    if (!validation.valid) {
      showToast({ type: 'error', title: 'Invalid Image File', message: validation.error });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => callback(reader.result);
    reader.readAsDataURL(file);
  };

  const handleAIAutoFill = () => {
    const selectedCategoryNames = allCategories
      .filter((c) => formData.categories.includes(c.id))
      .map((c) => c.name);
    const productNames = formData.products
      .map((p) => p.name?.trim())
      .filter(Boolean);

    const draft = AIController.suggestListingDetails({
      companyName: formData.company.name,
      businessType: formData.company.businessType,
      area: formData.address.area || formData.address.city || 'Coimbatore',
      selectedCategoryNames,
      productNames,
      allCategories
    });

    setFormData((prev) => ({
      ...prev,
      company: {
        ...prev.company,
        shortProfile: prev.company.shortProfile.trim() || draft.shortProfile,
        description: prev.company.description.trim() || draft.description
      },
      categories:
        prev.categories.length > 0 ? prev.categories : draft.suggestedCategoryIds,
      keywords: draft.keywords
    }));

    showToast({
      type: 'success',
      title: 'AI Draft & Keywords Ready',
      message: 'Populated company profile, categories, and 3-tier search keywords. Edit freely.'
    });
  };

  const goStep = (nextStep) => {
    setStep(nextStep);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddCustomCategory = async () => {
    if (!customCatName.trim()) {
      showToast({
        type: 'error',
        title: 'Category Name Required',
        message: 'Enter a Category name (and optional Subcategory) before adding.'
      });
      return;
    }
    if (isLiveBackend && !user) {
      showToast({
        type: 'error',
        title: 'Sign In Required',
        message: 'Please sign in first to add new categories to the directory.'
      });
      return;
    }
    setAddingCat(true);
    try {
      const res = await CategoryController.ensureCategoryHierarchy(customCatName, customSubcatName);
      if (res.categories) {
        setAllCategories(res.categories);
      }
      setFormData((prev) => ({
        ...prev,
        categories:
          res.categoryId && !prev.categories.includes(res.categoryId)
            ? [...prev.categories, res.categoryId]
            : prev.categories,
        subcategories:
          res.subcategoryId && !prev.subcategories.includes(res.subcategoryId)
            ? [...prev.subcategories, res.subcategoryId]
            : prev.subcategories
      }));
      setCustomCatName('');
      setCustomSubcatName('');
      showToast({
        type: 'success',
        title: 'Category Ready',
        message: 'Category added and selected for this business listing.'
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could Not Add Category',
        message: err?.message || 'Unable to save category.'
      });
    } finally {
      setAddingCat(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;
    if (!formData.company.name?.trim()) {
      setStep(1);
      showToast({
        type: 'error',
        title: 'Company Name Required',
        message: 'Please enter a valid Company Name before submitting.'
      });
      return;
    }
    if (isLiveBackend && !user) {
      showToast({
        type: 'error',
        title: 'Sign In Required',
        message: 'Please sign in first so your business listing is linked to your owner account.'
      });
      return;
    }
    submitLockRef.current = true;
    setSubmitting(true);
    try {
      let payloadToSave = formData;
      if (customCatName.trim()) {
        const res = await CategoryController.ensureCategoryHierarchy(customCatName, customSubcatName);
        if (res.categories) setAllCategories(res.categories);
        payloadToSave = {
          ...formData,
          categories:
            res.categoryId && !formData.categories.includes(res.categoryId)
              ? [...formData.categories, res.categoryId]
              : formData.categories,
          subcategories:
            res.subcategoryId && !formData.subcategories.includes(res.subcategoryId)
              ? [...formData.subcategories, res.subcategoryId]
              : formData.subcategories
        };
        setFormData(payloadToSave);
        setCustomCatName('');
        setCustomSubcatName('');
      }
      const shouldAutoPublish = isStaffOrAdmin && publishImmediately;
      const created = await CompanyController.submitBusinessRegistration({
        ...payloadToSave,
        publishImmediately: shouldAutoPublish
      });
      setCreatedCompany(created);
      showToast({
        type: 'success',
        title: created.status === 'approved' ? 'Business Published Live' : 'Listing Submitted for Approval',
        message:
          created.status === 'approved'
            ? `${created.name} is approved and live in Explore Businesses.`
            : `${created.name} was saved with Pending status and awaits admin approval.`
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could Not Submit Listing',
        message: err?.message || 'Failed to save listing.'
      });
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const filteredCategories = allCategories.filter((c) =>
    !catFilter.trim()
      ? true
      : c.name.toLowerCase().includes(catFilter.trim().toLowerCase())
  );

  const resolvedMapUrl =
    formData.address.mapUrl?.trim() ||
    (formData.address.latitude && formData.address.longitude
      ? `https://www.openstreetmap.org/?mlat=${formData.address.latitude}&mlon=${formData.address.longitude}#map=15/${formData.address.latitude}/${formData.address.longitude}`
      : `https://www.openstreetmap.org/search?query=${encodeURIComponent(
          [formData.address.addressLine, formData.address.area, formData.address.city, 'Tamil Nadu']
            .filter(Boolean)
            .join(', ')
        )}`);

  if (createdCompany) {
    return (
      <div className="wizard-page">
        <div className="container wizard-shell">
          <div className="wizard-card" style={{ textAlign: 'center', padding: '3.25rem 2rem' }}>
            <CheckCircle2 size={54} color="var(--color-success)" style={{ margin: '0 auto 1rem' }} />
            <div style={{ marginBottom: '0.65rem' }}>
              <StatusBadge status={createdCompany.status || 'pending'} />
            </div>
            <h1 style={{ fontSize: '1.75rem', marginBottom: '0.6rem' }}>
              {createdCompany.status === 'approved'
                ? 'Business Published Live in Explore Businesses'
                : 'Business Listing Submitted for Approval'}
            </h1>
            <p style={{ maxWidth: 560, margin: '0 auto 2rem' }}>
              {createdCompany.status === 'approved' ? (
                <>
                  <strong>{createdCompany.name}</strong> is saved in <code>companies</code> as{' '}
                  <strong>Approved</strong> and is visible in Explore Businesses right now.
                </>
              ) : (
                <>
                  <strong>{createdCompany.name}</strong> has been saved with <strong>Pending Review</strong>{' '}
                  status. Public listings become visible in Search after admin verification and approval.
                </>
              )}
            </p>

            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
              {createdCompany.status === 'approved' && (
                <Link to="/search" className="btn btn-green">
                  View in Explore Businesses
                </Link>
              )}
              <Link to="/business-dashboard" className="btn btn-primary">
                Track in Owner Dashboard
              </Link>
              <Link to="/search" className="btn btn-outline">
                Browse Approved Listings
              </Link>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setCreatedCompany(null);
                  setFormData(INITIAL_STATE);
                  setStep(1);
                }}
              >
                Submit Another Business
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wizard-page">
      <div className="container wizard-shell">
        <div className="wizard-header">
          <h1 style={{ fontSize: '1.85rem', marginBottom: '0.35rem' }}>
            Business Registration &amp; Data Entry
          </h1>
          <p className="mb-0">
            Enter your company profile, branches, products, and certifications. New listings are submitted for admin review before appearing publicly.
          </p>
        </div>

        {catError && (
          <div className="alert alert-danger py-2 px-3 small mb-3" role="alert">
            <strong>Category Load Error:</strong> {catError}
          </div>
        )}

        {isLiveBackend && !authLoading && !user && (
          <div className="alert alert-warning d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <span className="small mb-0">
              Sign in with Google before submitting so this listing is linked to your account.
            </span>
            <div className="d-flex gap-2">
              <Link to="/login" className="btn btn-primary btn-sm">Sign In with Google</Link>
              <Link to="/register" className="btn btn-outline btn-sm">Create Account</Link>
            </div>
          </div>
        )}

        <div className="alert alert-info d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <span className="small mb-0">
            New submissions start in <strong>Pending Approval</strong> status. If your business is already imported in the directory, do not create duplicates—business ownership verification will be available later.
          </span>
          <Link to="/search" className="btn btn-outline-primary btn-sm">
            Check Directory First
          </Link>
        </div>

        <div className="wizard-stepper" role="tablist" aria-label="Business data entry steps">
          {STEPS.map((s) => (
            <button
              key={s.num}
              type="button"
              className={`wizard-step-pill ${step === s.num ? 'active' : s.num < step ? 'completed' : ''}`}
              onClick={() => goStep(s.num)}
            >
              <span className="wizard-step-num">{s.num}</span>
              <span>{s.label}</span>
            </button>
          ))}
        </div>

        <form key={step} className="wizard-card" onSubmit={handleSubmit} noValidate>
          {/* STEP 1: Business Info */}
          {step === 1 && (
            <div>
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Company Details &amp; Categories</h2>
                <button
                  type="button"
                  className="btn btn-green btn-sm"
                  onClick={handleAIAutoFill}
                >
                  <Tag size={14} /> Suggest Profile &amp; Keywords
                </button>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-cname">Company Name</label>
                  <input
                    id="wiz-cname"
                    type="text"
                    className="form-control"
                    value={formData.company.name}
                    onChange={(e) => updateNested('company', 'name', e.target.value)}
                    placeholder="e.g. Bharath Textile Machineries Pvt Ltd"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-btype">Business Type</label>
                  <select
                    id="wiz-btype"
                    className="form-control"
                    value={formData.company.businessType}
                    onChange={(e) => updateNested('company', 'businessType', e.target.value)}
                  >
                    {BUSINESS_TYPES.map((bt) => (
                      <option key={bt} value={bt}>{bt}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <div className="flex-between" style={{ marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <label className="form-label mb-0">
                    Categories ({formData.categories.length} selected)
                  </label>
                  <div style={{ position: 'relative', width: 230 }}>
                    <Search size={14} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
                    <input
                      type="text"
                      className="form-control"
                      style={{ padding: '0.32rem 0.65rem 0.32rem 1.85rem', fontSize: '0.82rem' }}
                      placeholder="Filter categories..."
                      value={catFilter}
                      onChange={(e) => setCatFilter(e.target.value)}
                    />
                  </div>
                </div>

                <div className="category-pick-grid">
                  {filteredCategories.length === 0 ? (
                    <div className="text-xs text-muted" style={{ gridColumn: '1 / -1', padding: '0.5rem 0.25rem' }}>
                      {allCategories.length === 0
                        ? 'No categories exist in the database yet. Enter a new Category and optional Subcategory below.'
                        : 'No existing category matches your filter. Add it as a new category below.'}
                    </div>
                  ) : (
                    filteredCategories.map((cat) => {
                      const selected = formData.categories.includes(cat.id);
                      return (
                        <label
                          key={cat.id}
                          className="filter-checkbox"
                          style={{
                            padding: '0.45rem 0.65rem',
                            borderRadius: 6,
                            border: `1px solid ${selected ? 'var(--color-primary)' : 'var(--color-border)'}`,
                            backgroundColor: selected ? 'var(--color-primary-tint)' : '#FFFFFF'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setFormData((prev) => ({
                                ...prev,
                                categories: checked
                                  ? [...prev.categories, cat.id]
                                  : prev.categories.filter((id) => id !== cat.id)
                              }));
                            }}
                          />
                          <span className="text-xs fw-600">{cat.name}</span>
                        </label>
                      );
                    })
                  )}
                </div>

                {allCategories
                  .filter((c) => formData.categories.includes(c.id) && (c.subcategories || []).length > 0)
                  .map((parentCat) => (
                    <div key={`subs-${parentCat.id}`} className="mt-2 p-2 rounded border bg-light">
                      <div className="text-xs fw-600 mb-1">Subcategories for {parentCat.name}</div>
                      <div className="d-flex flex-wrap gap-2">
                        {parentCat.subcategories.map((sub) => {
                          const subChecked = formData.subcategories.includes(sub.id);
                          return (
                            <label
                              key={sub.id}
                              className="filter-checkbox text-xs"
                              style={{
                                padding: '0.25rem 0.55rem',
                                borderRadius: 6,
                                border: `1px solid ${subChecked ? 'var(--color-primary)' : 'var(--color-border)'}`,
                                backgroundColor: subChecked ? 'var(--color-primary-tint)' : '#FFFFFF'
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={subChecked}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setFormData((prev) => ({
                                    ...prev,
                                    subcategories: checked
                                      ? [...prev.subcategories, sub.id]
                                      : prev.subcategories.filter((id) => id !== sub.id)
                                  }));
                                }}
                              />
                              <span>{sub.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                <div className="mt-2 p-3 rounded border" style={{ backgroundColor: 'var(--color-bg-light)' }}>
                  <div className="text-xs fw-600 mb-2">Add New Category / Subcategory (Optional)</div>
                  <div className="d-flex gap-2 flex-wrap align-items-center">
                    <input
                      type="text"
                      className="form-control"
                      style={{ flex: '1 1 180px', fontSize: '0.85rem' }}
                      placeholder="New Category (e.g. Precision Tools)"
                      value={customCatName}
                      onChange={(e) => setCustomCatName(e.target.value)}
                    />
                    <input
                      type="text"
                      className="form-control"
                      style={{ flex: '1 1 180px', fontSize: '0.85rem' }}
                      placeholder="Subcategory (optional, e.g. CNC Fixtures)"
                      value={customSubcatName}
                      onChange={(e) => setCustomSubcatName(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      disabled={addingCat}
                      onClick={handleAddCustomCategory}
                    >
                      <Plus size={14} /> {addingCat ? 'Adding...' : 'Add Category'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="wiz-short">Company Profile (Summary)</label>
                <input
                  id="wiz-short"
                  type="text"
                  className="form-control"
                  value={formData.company.shortProfile}
                  onChange={(e) => updateNested('company', 'shortProfile', e.target.value)}
                  placeholder="Brief overview of your company and core specialization"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="wiz-desc">Description</label>
                <textarea
                  id="wiz-desc"
                  rows={4}
                  className="form-control"
                  value={formData.company.description}
                  onChange={(e) => updateNested('company', 'description', e.target.value)}
                  placeholder="Detailed business description, infrastructure, capabilities, and markets served..."
                />
              </div>

              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-year">Year Established</label>
                  <input
                    id="wiz-year"
                    type="number"
                    className="form-control"
                    value={formData.company.yearEstablished}
                    onChange={(e) => updateNested('company', 'yearEstablished', e.target.value)}
                    placeholder="e.g. 2012"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-emp">Team Size</label>
                  <input
                    id="wiz-emp"
                    type="text"
                    className="form-control"
                    value={formData.company.employeeCount}
                    onChange={(e) => updateNested('company', 'employeeCount', e.target.value)}
                    placeholder="e.g. 25–50 Employees"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Company Logo</label>
                  <div className="flex-center">
                    <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                      <Upload size={14} /> Upload Logo
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                        hidden
                        onChange={(e) =>
                          handleFilePreview(e.target.files?.[0], (url) => updateNested('images', 'logoUrl', url))
                        }
                      />
                    </label>
                    {formData.images.logoUrl && (
                      <img src={formData.images.logoUrl} alt="Logo preview" style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover' }} />
                    )}
                  </div>
                </div>
              </div>

              <KeywordTierEditor
                keywords={formData.keywords}
                onChange={(nextKw) => setFormData((prev) => ({ ...prev, keywords: nextKw }))}
                onSuggestKeywords={handleAIAutoFill}
              />
            </div>
          )}

          {/* STEP 2: Address, Location Map & Contact */}
          {step === 2 && (
            <div>
              <h2 style={{ fontSize: '1.25rem', marginBottom: '1.25rem' }}>Company Address, Location Map &amp; Contact</h2>

              <div className="form-group">
                <label className="form-label" htmlFor="wiz-addr">Company Address</label>
                <input
                  id="wiz-addr"
                  type="text"
                  className="form-control"
                  value={formData.address.addressLine}
                  onChange={(e) => updateNested('address', 'addressLine', e.target.value)}
                  placeholder="Door No, Street, Industrial Estate / Plot No"
                />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-area">Area / Locality</label>
                  <input
                    id="wiz-area"
                    type="text"
                    className="form-control"
                    value={formData.address.area}
                    onChange={(e) => updateNested('address', 'area', e.target.value)}
                    placeholder="e.g. Avinashi Road / Guindy"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-city">City</label>
                  <select
                    id="wiz-city"
                    className="form-control"
                    value={formData.address.city}
                    onChange={(e) => {
                      const cityName = e.target.value;
                      const match = TN_CITIES.find((c) => c.name === cityName);
                      updateNested('address', 'city', cityName);
                      if (match) updateNested('address', 'district', match.district);
                    }}
                  >
                    {TN_CITIES.map((c) => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-dist">District</label>
                  <input
                    id="wiz-dist"
                    type="text"
                    className="form-control"
                    value={formData.address.district}
                    onChange={(e) => updateNested('address', 'district', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-state">State</label>
                  <input
                    id="wiz-state"
                    type="text"
                    className="form-control"
                    value={formData.address.state}
                    onChange={(e) => updateNested('address', 'state', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-pin">Pincode</label>
                  <input
                    id="wiz-pin"
                    type="text"
                    maxLength={6}
                    className="form-control"
                    value={formData.address.pincode}
                    onChange={(e) => updateNested('address', 'pincode', e.target.value)}
                    placeholder="e.g. 641021"
                  />
                </div>
              </div>

              {/* Location Map Section */}
              <div className="review-block" style={{ marginTop: '0.5rem', marginBottom: '1.25rem' }}>
                <div className="flex-center fw-600 text-sm" style={{ marginBottom: '0.75rem' }}>
                  <MapPin size={16} className="text-primary" />
                  <span>Location Map</span>
                </div>
                <div className="grid-3">
                  <div className="form-group" style={{ gridColumn: 'span 1' }}>
                    <label className="form-label" htmlFor="wiz-lat">Latitude</label>
                    <input
                      id="wiz-lat"
                      type="text"
                      className="form-control"
                      placeholder="e.g. 11.0168"
                      value={formData.address.latitude}
                      onChange={(e) => updateNested('address', 'latitude', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="wiz-lng">Longitude</label>
                    <input
                      id="wiz-lng"
                      type="text"
                      className="form-control"
                      placeholder="e.g. 76.9558"
                      value={formData.address.longitude}
                      onChange={(e) => updateNested('address', 'longitude', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="wiz-mapurl">Map Share Link</label>
                    <input
                      id="wiz-mapurl"
                      type="url"
                      className="form-control"
                      placeholder="https://maps.google.com/..."
                      value={formData.address.mapUrl}
                      onChange={(e) => updateNested('address', 'mapUrl', e.target.value)}
                    />
                  </div>
                </div>
                <div className="map-preview-box">
                  <div className="text-xs text-secondary">
                    <strong>Map Preview:</strong>{' '}
                    {formData.address.latitude && formData.address.longitude
                      ? `Coordinates (${formData.address.latitude}, ${formData.address.longitude})`
                      : `${formData.address.city || 'Tamil Nadu'} — ${formData.address.addressLine || 'Address preview'}`}
                  </div>
                  <a
                    href={resolvedMapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline-primary btn-sm"
                  >
                    <ExternalLink size={13} /> Open Map Preview
                  </a>
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-cemail">Email ID</label>
                  <input
                    id="wiz-cemail"
                    type="email"
                    className="form-control"
                    value={formData.company.email}
                    onChange={(e) => updateNested('company', 'email', e.target.value)}
                    placeholder="info@company.in"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-web">Website</label>
                  <input
                    id="wiz-web"
                    type="url"
                    className="form-control"
                    value={formData.company.website}
                    onChange={(e) => updateNested('company', 'website', e.target.value)}
                    placeholder="https://www.company.in"
                  />
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-cphone">Company Phone</label>
                  <input
                    id="wiz-cphone"
                    type="tel"
                    className="form-control"
                    value={formData.company.phone}
                    onChange={(e) => updateNested('company', 'phone', e.target.value)}
                    placeholder="+91 98400 12345"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-wa">WhatsApp Number</label>
                  <input
                    id="wiz-wa"
                    type="tel"
                    className="form-control"
                    value={formData.company.whatsapp}
                    onChange={(e) => updateNested('company', 'whatsapp', e.target.value)}
                  />
                </div>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--color-border)', margin: '1rem 0 1.25rem' }} />

              <h3 style={{ fontSize: '1.05rem', marginBottom: '0.85rem' }}>Contact Person Details</h3>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-cpname">Contact Person&apos;s Name</label>
                  <input
                    id="wiz-cpname"
                    type="text"
                    className="form-control"
                    value={formData.contactPerson.name}
                    onChange={(e) => updateNested('contactPerson', 'name', e.target.value)}
                    placeholder="e.g. Senthil Kumar N."
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-cpdesig">Designation</label>
                  <input
                    id="wiz-cpdesig"
                    type="text"
                    className="form-control"
                    value={formData.contactPerson.designation}
                    onChange={(e) => updateNested('contactPerson', 'designation', e.target.value)}
                    placeholder="e.g. Managing Director / Partner"
                  />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-cpphone">Contact Person Phone</label>
                  <input
                    id="wiz-cpphone"
                    type="tel"
                    className="form-control"
                    value={formData.contactPerson.phone}
                    onChange={(e) => updateNested('contactPerson', 'phone', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="wiz-cpemail">Contact Person Email</label>
                  <input
                    id="wiz-cpemail"
                    type="email"
                    className="form-control"
                    value={formData.contactPerson.email}
                    onChange={(e) => updateNested('contactPerson', 'email', e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Products/Services + Images, Certifications, Office Timings */}
          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
              {/* Products & Services + Images */}
              <div>
                <div className="flex-between" style={{ marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Products / Services &amp; Images</h2>
                    <p className="text-sm mb-0">Add product or service descriptions and upload images.</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        products: [
                          ...prev.products,
                          { id: `tmp-p-${Date.now()}`, type: 'Product', name: '', description: '', priceRange: '', moq: '', imageUrl: '' }
                        ]
                      }))
                    }
                  >
                    <Plus size={15} /> Add Product / Service
                  </button>
                </div>

                {formData.products.map((prod, idx) => (
                  <div key={prod.id} className="review-block">
                    <div className="flex-between" style={{ marginBottom: '0.75rem' }}>
                      <span className="fw-600 text-sm">Product / Service #{idx + 1}</span>
                      {formData.products.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              products: prev.products.filter((p) => p.id !== prod.id)
                            }))
                          }
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      )}
                    </div>

                    <div className="grid-3">
                      <div className="form-group">
                        <label className="form-label">Product / Service Name</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g. Ring Spinning Frame"
                          value={prod.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormData((prev) => ({
                              ...prev,
                              products: prev.products.map((p) => (p.id === prod.id ? { ...p, name: val } : p))
                            }));
                          }}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Type</label>
                        <select
                          className="form-control"
                          value={prod.type}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormData((prev) => ({
                              ...prev,
                              products: prev.products.map((p) => (p.id === prod.id ? { ...p, type: val } : p))
                            }));
                          }}
                        >
                          <option value="Product">Product</option>
                          <option value="Service">Service</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Price / Range</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g. ₹450 – ₹1,200"
                          value={prod.priceRange}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormData((prev) => ({
                              ...prev,
                              products: prev.products.map((p) => (p.id === prod.id ? { ...p, priceRange: val } : p))
                            }));
                          }}
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Description</label>
                      <textarea
                        rows={2}
                        className="form-control"
                        placeholder="Specifications, dimensions, or service overview"
                        value={prod.description}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFormData((prev) => ({
                            ...prev,
                            products: prev.products.map((p) => (p.id === prod.id ? { ...p, description: val } : p))
                          }));
                        }}
                      />
                    </div>

                    <div className="flex-center">
                      <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                        <Upload size={14} /> Upload Product / Service Image
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                          hidden
                          onChange={(e) =>
                            handleFilePreview(e.target.files?.[0], (url) =>
                              setFormData((prev) => ({
                                ...prev,
                                products: prev.products.map((p) => (p.id === prod.id ? { ...p, imageUrl: url } : p))
                              }))
                            )
                          }
                        />
                      </label>
                      {prod.imageUrl && (
                        <img src={prod.imageUrl} alt="Product preview" style={{ width: 64, height: 46, objectFit: 'cover', borderRadius: 4, border: '1px solid var(--color-border)' }} />
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Certifications (ISO etc.) */}
              <div>
                <div className="flex-between" style={{ marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div className="flex-center">
                    <Award size={19} className="text-primary" />
                    <h3 style={{ fontSize: '1.15rem', margin: 0 }}>Certifications (ISO, FSSAI, BIS, GOTS, etc.)</h3>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        certifications: [
                          ...prev.certifications,
                          { id: `tmp-c-${Date.now()}`, name: '', certificateNumber: '', issuingAuthority: '', issueDate: '', expiryDate: '', imageUrl: '' }
                        ]
                      }))
                    }
                  >
                    <Plus size={14} /> Add Certification
                  </button>
                </div>

                {formData.certifications.map((cert, idx) => (
                  <div key={cert.id} className="review-block">
                    <div className="flex-between" style={{ marginBottom: '0.65rem' }}>
                      <span className="fw-600 text-sm">Certification #{idx + 1}</span>
                      {formData.certifications.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              certifications: prev.certifications.filter((c) => c.id !== cert.id)
                            }))
                          }
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      )}
                    </div>
                    <div className="grid-3">
                      <div className="form-group">
                        <label className="form-label">Certification Name</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g. ISO 9001:2015"
                          value={cert.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormData((prev) => ({
                              ...prev,
                              certifications: prev.certifications.map((c) => (c.id === cert.id ? { ...c, name: val } : c))
                            }));
                          }}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Certificate Number</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g. ISO-IN-44821"
                          value={cert.certificateNumber}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormData((prev) => ({
                              ...prev,
                              certifications: prev.certifications.map((c) => (c.id === cert.id ? { ...c, certificateNumber: val } : c))
                            }));
                          }}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Issuing Authority</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g. TUV Rheinland"
                          value={cert.issuingAuthority}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormData((prev) => ({
                              ...prev,
                              certifications: prev.certifications.map((c) => (c.id === cert.id ? { ...c, issuingAuthority: val } : c))
                            }));
                          }}
                        />
                      </div>
                    </div>
                    <div className="grid-3">
                      <div className="form-group">
                        <label className="form-label">Issue Date</label>
                        <input
                          type="date"
                          className="form-control"
                          value={cert.issueDate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormData((prev) => ({
                              ...prev,
                              certifications: prev.certifications.map((c) => (c.id === cert.id ? { ...c, issueDate: val } : c))
                            }));
                          }}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Expiry Date</label>
                        <input
                          type="date"
                          className="form-control"
                          value={cert.expiryDate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormData((prev) => ({
                              ...prev,
                              certifications: prev.certifications.map((c) => (c.id === cert.id ? { ...c, expiryDate: val } : c))
                            }));
                          }}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Certificate Image</label>
                        <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', width: '100%' }}>
                          <Upload size={14} /> Upload Image
                          <input
                            type="file"
                            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                            hidden
                            onChange={(e) =>
                              handleFilePreview(e.target.files?.[0], (url) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  certifications: prev.certifications.map((c) => (c.id === cert.id ? { ...c, imageUrl: url } : c))
                                }))
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Office Timings */}
              <div>
                <div className="flex-center" style={{ marginBottom: '0.85rem' }}>
                  <Clock size={19} className="text-primary" />
                  <h3 style={{ fontSize: '1.15rem', margin: 0 }}>Office Timings</h3>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Day</th><th>Opening Time</th><th>Closing Time</th><th>Closed</th></tr>
                    </thead>
                    <tbody>
                      {formData.timings.map((slot, idx) => (
                        <tr key={slot.day}>
                          <td className="fw-600">{slot.day}</td>
                          <td>
                            <input
                              type="time"
                              className="form-control"
                              disabled={slot.isClosed}
                              value={slot.openTime}
                              onChange={(e) => {
                                const val = e.target.value;
                                setFormData((prev) => ({
                                  ...prev,
                                  timings: prev.timings.map((t, i) => (i === idx ? { ...t, openTime: val } : t))
                                }));
                              }}
                            />
                          </td>
                          <td>
                            <input
                              type="time"
                              className="form-control"
                              disabled={slot.isClosed}
                              value={slot.closeTime}
                              onChange={(e) => {
                                const val = e.target.value;
                                setFormData((prev) => ({
                                  ...prev,
                                  timings: prev.timings.map((t, i) => (i === idx ? { ...t, closeTime: val } : t))
                                }));
                              }}
                            />
                          </td>
                          <td>
                            <label className="filter-checkbox">
                              <input
                                type="checkbox"
                                checked={slot.isClosed}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setFormData((prev) => ({
                                    ...prev,
                                    timings: prev.timings.map((t, i) => (i === idx ? { ...t, isClosed: checked } : t))
                                  }));
                                }}
                              />
                              <span>Closed</span>
                            </label>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Review & Publish */}
          {step === 4 && (
            <div>
              <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>Review &amp; Publish Listing</h2>

              <div className="review-block">
                <div className="flex-between" style={{ marginBottom: '0.45rem' }}>
                  <span className="fw-600">Company Details &amp; Categories</span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => goStep(1)}>
                    <Edit3 size={14} /> Edit
                  </button>
                </div>
                <div className="fw-600">{formData.company.name || 'New Tamil Nadu Business'}</div>
                <div className="text-xs text-muted" style={{ marginBottom: '0.35rem' }}>
                  {formData.company.businessType} | Categories: {formData.categories.length}
                </div>
                {formData.company.shortProfile && <div className="text-sm">{formData.company.shortProfile}</div>}
                {formData.company.description && <div className="text-xs text-muted" style={{ marginTop: 4 }}>{formData.company.description}</div>}
              </div>

              <div className="review-block">
                <div className="flex-between" style={{ marginBottom: '0.45rem' }}>
                  <span className="fw-600">Address, Map &amp; Contact Person</span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => goStep(2)}>
                    <Edit3 size={14} /> Edit
                  </button>
                </div>
                <div className="text-sm">
                  {[formData.address.addressLine, formData.address.area, formData.address.city, formData.address.district, formData.address.pincode]
                    .filter(Boolean)
                    .join(', ') || 'No address entered'}
                </div>
                <div className="text-xs text-muted" style={{ marginTop: 4 }}>
                  Email: {formData.company.email || '—'} | Website: {formData.company.website || '—'} | Phone: {formData.company.phone || '—'}
                </div>
                <div className="text-xs text-muted" style={{ marginTop: 2 }}>
                  Contact Person: {formData.contactPerson.name || '—'} {formData.contactPerson.designation ? `(${formData.contactPerson.designation})` : ''}
                </div>
              </div>

              <div className="review-block">
                <div className="flex-between" style={{ marginBottom: '0.45rem' }}>
                  <span className="fw-600">Products, Certifications &amp; Office Timings</span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => goStep(3)}>
                    <Edit3 size={14} /> Edit
                  </button>
                </div>
                <div className="text-sm">
                  Products / Services: {formData.products.filter((p) => p.name.trim()).map((p) => p.name).join(', ') || 'None entered'}
                </div>
                <div className="text-xs text-muted" style={{ marginTop: 4 }}>
                  Certifications: {formData.certifications.filter((c) => c.name.trim()).map((c) => c.name).join(', ') || 'None entered'}
                </div>
                <div className="text-xs text-muted" style={{ marginTop: 4 }}>
                  Sample Monday Hours: {formData.timings[0]?.isClosed ? 'Closed' : `${formatTime12h(formData.timings[0]?.openTime)} – ${formatTime12h(formData.timings[0]?.closeTime)}`}
                </div>
              </div>

              <div className="review-block">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                  <span className="fw-600">Search Keywords (Primary / Secondary / Third)</span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => goStep(1)}>
                    <Edit3 size={14} /> Edit Keywords
                  </button>
                </div>
                <div className="text-xs text-muted mb-2">
                  Primary ({formData.keywords.primary.length}/3):{' '}
                  {formData.keywords.primary.join(', ') || 'None'} |{' '}
                  Secondary ({formData.keywords.secondary.length}/5):{' '}
                  {formData.keywords.secondary.join(', ') || 'None'} |{' '}
                  Third ({formData.keywords.third.length}/10):{' '}
                  {formData.keywords.third.length} term(s)
                </div>
                <div className="text-xs text-muted">
                  Plan &amp; Verification: Listings start on the <strong>Free Standard</strong> tier.
                  {isStaffOrAdmin
                    ? ' Because you are signed in as Staff / Admin, you can publish this listing straight to Explore Businesses or leave it in Pending Approval.'
                    : ' Public owner submissions start in Pending Approval until reviewed by KovaiGrowth administrators.'}
                </div>
              </div>
            </div>
          )}

          {isStaffOrAdmin && (
            <div className="alert alert-light border mt-3 mb-2 py-2 px-3">
              <label className="filter-checkbox mb-0 small fw-600" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={publishImmediately}
                  onChange={(e) => setPublishImmediately(e.target.checked)}
                />
                <span>
                  Approve and publish immediately to Explore Businesses (Staff / Admin Data Entry)
                </span>
              </label>
            </div>
          )}

          <div className="wizard-footer flex-wrap">
            {step > 1 ? (
              <button type="button" className="btn btn-outline" onClick={() => goStep(step - 1)}>
                Back
              </button>
            ) : (
              <div />
            )}

            <div className="d-flex align-items-center gap-2 flex-wrap">
              {step < 4 && (
                <button type="submit" className="btn btn-outline-primary" disabled={submitting}>
                  {submitting
                    ? 'Submitting...'
                    : isStaffOrAdmin && publishImmediately
                    ? 'Save & Publish Live'
                    : 'Submit for Approval'}
                </button>
              )}

              {step < 4 ? (
                <button type="button" className="btn btn-primary" onClick={() => goStep(step + 1)}>
                  Next
                </button>
              ) : (
                <button type="submit" className="btn btn-accent" disabled={submitting}>
                  {submitting
                    ? 'Submitting...'
                    : isStaffOrAdmin && publishImmediately
                    ? 'Save & Publish to Explore Businesses'
                    : 'Submit Listing for Approval'}
                </button>
              )}
            </div>
          </div>
        </form>

        <p className="text-xs text-muted" style={{ textAlign: 'center', marginTop: '1rem' }}>
          {isLiveBackend
            ? 'New submissions enter Pending Approval until reviewed by an administrator.'
            : 'Frontend demo mode: new submissions start with Pending status and can be approved from the Admin Dashboard.'}
        </p>
      </div>
    </div>
  );
}
