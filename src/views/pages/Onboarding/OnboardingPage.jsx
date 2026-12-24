import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AOS from 'aos';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Check,
  FileText,
  MapPin,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Store,
  Tag,
  User
} from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { COIMBATORE_AREAS, USER_ROLES } from '../../../utils/constants';
import {
  ONBOARDING_HEARD_FROM_OPTIONS,
  ONBOARDING_Q1_OPTIONS,
  PATH_A_ACTION_OPTIONS,
  PATH_A_DISCOVERY_OPTIONS,
  PATH_A_INTEREST_OPTIONS,
  PATH_A_PRIORITY_OPTIONS,
  PATH_B_BUSINESS_TYPES,
  PATH_B_GOALS,
  PATH_B_INDUSTRIES,
  PATH_B_PROMOTION_REACH,
  PATH_C_GOALS,
  PATH_C_PROFESSIONS,
  PATH_C_SERVICE_REACH,
  PATH_C_SERVICE_SUGGESTIONS,
  resolveAccountSegment
} from '../../../utils/onboardingConfig';
import { normalizeIndianPhoneE164 } from '../../../utils/validationHelper';
import { BrandMark } from '../../components/common/BrandMark';
import './OnboardingPage.css';

const Q1_ICONS = {
  customer: Search,
  business_owner: Store,
  professional: Briefcase,
  promotions: Tag
};

function toggleArrayItem(list, item) {
  const arr = Array.isArray(list) ? list : [];
  return arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];
}

export function OnboardingPage() {
  useSEO('Welcome Setup — KovaiGrowth', 'Personalize your KovaiGrowth experience in a few quick questions.');
  const { user, authLoading, updateProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const isRetake = new URLSearchParams(location.search).get('retake') === '1';

  const isGoogleUser = user?.authProvider === 'google';

  const [stepId, setStepId] = useState('q1');
  const [userIntent, setUserIntent] = useState('');
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');

  // Path A: General Customers
  const [customerInterests, setCustomerInterests] = useState([]);
  const [discoveryScope, setDiscoveryScope] = useState('');
  const [decisionPriorities, setDecisionPriorities] = useState([]);
  const [preferredActions, setPreferredActions] = useState([]);

  // Path B: Business Owners
  const [businessType, setBusinessType] = useState('');
  const [industry, setIndustry] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [city, setCity] = useState('Coimbatore');
  const [areaLocality, setAreaLocality] = useState('');
  const [pincode, setPincode] = useState('');
  const [businessGoals, setBusinessGoals] = useState([]);
  const [promotionReach, setPromotionReach] = useState('');
  const [openListingAfter, setOpenListingAfter] = useState(false);

  // Path C: Working Professionals
  const [profession, setProfession] = useState('');
  const [professionalServices, setProfessionalServices] = useState([]);
  const [customServiceInput, setCustomServiceInput] = useState('');
  const [serviceReach, setServiceReach] = useState('');
  const [professionalGoals, setProfessionalGoals] = useState([]);

  // Final Common Question
  const [referralSource, setReferralSource] = useState('');
  const [referralDetail, setReferralDetail] = useState('');

  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const advanceTimerRef = useRef(null);

  const clearPendingAdvance = () => {
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  };

  useEffect(() => clearPendingAdvance, []);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login', { replace: true });
    }
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (!user) return;
    setFullName((prev) => prev || user.fullName || '');
    setMobile((prev) => prev || user.mobile || '');
    setCity((prev) => prev || user.city || 'Coimbatore');
    setAreaLocality((prev) => prev || user.areaLocality || '');
    setPincode((prev) => prev || user.pincode || '');
    setUserIntent((prev) => prev || user.userIntent || '');
    setCustomerInterests((prev) => (prev.length ? prev : user.customerInterests || []));
    setDiscoveryScope((prev) => prev || user.discoveryScope || '');
    setDecisionPriorities((prev) => (prev.length ? prev : user.decisionPriorities || []));
    setPreferredActions((prev) => (prev.length ? prev : user.preferredActions || []));
    setBusinessType((prev) => prev || user.intentBusinessType || '');
    setIndustry((prev) => prev || user.intentCategory || '');
    setCompanyName((prev) => prev || user.intentCompanyName || '');
    setBusinessGoals((prev) => (prev.length ? prev : user.businessGoals || []));
    setPromotionReach((prev) => prev || user.promotionReach || '');
    setProfession((prev) => prev || user.profession || '');
    setProfessionalServices((prev) => (prev.length ? prev : user.professionalServices || []));
    setServiceReach((prev) => prev || user.serviceReach || '');
    setProfessionalGoals((prev) => (prev.length ? prev : user.professionalGoals || []));
    setReferralSource((prev) => prev || user.referralSource || '');
    setReferralDetail((prev) => prev || user.referralDetail || '');

    if (!isRetake && (user.onboardingDismissed || user.onboardingCompleted) && isGoogleUser && !user.termsAcceptedAt) {
      setStepId('terms');
    }
  }, [user, isGoogleUser, isRetake]);

  const skipIndustryStep = Boolean(!isRetake && user?.intentCategory && !['b3'].includes(stepId));

  const flowSequence = useMemo(() => {
    let base;
    if (userIntent === 'business_owner') {
      base = skipIndustryStep
        ? ['q1', 'b2', 'b4', 'b5', 'b6', 'final']
        : ['q1', 'b2', 'b3', 'b4', 'b5', 'b6', 'final'];
    } else if (userIntent === 'professional') {
      base = ['q1', 'c2', 'c3', 'c4', 'c5', 'final'];
    } else {
      base = ['q1', 'a2', 'a3', 'a4', 'a5', 'final'];
    }
    if (isGoogleUser && !user?.termsAcceptedAt) {
      return [...base, 'terms'];
    }
    return base;
  }, [userIntent, isGoogleUser, user?.termsAcceptedAt, skipIndustryStep]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      AOS.init({ duration: 420, easing: 'ease-out-cubic', once: true, offset: 20 });
      AOS.refreshHard();
    }
  }, [stepId, userIntent]);

  const currentIdx = Math.max(0, flowSequence.indexOf(stepId));
  const totalSteps = flowSequence.length;
  const progressPct = Math.round(((currentIdx + 1) / Math.max(1, totalSteps)) * 100);

  const segment = resolveAccountSegment(userIntent);
  const pathTitle =
    segment === 'business'
      ? 'Business Owner Setup'
      : segment === 'professional'
      ? 'Professional Setup'
      : 'Customer Discovery';

  const nextStep = () => {
    clearPendingAdvance();
    setFormError('');
    const idx = flowSequence.indexOf(stepId);
    if (idx >= 0 && idx < flowSequence.length - 1) {
      setStepId(flowSequence[idx + 1]);
    }
  };

  const advanceToStep = (targetStep) => {
    clearPendingAdvance();
    advanceTimerRef.current = setTimeout(() => {
      advanceTimerRef.current = null;
      setFormError('');
      setStepId(targetStep);
    }, 120);
  };

  const prevStep = () => {
    clearPendingAdvance();
    setFormError('');
    const idx = flowSequence.indexOf(stepId);
    if (idx > 0) {
      setStepId(flowSequence[idx - 1]);
    }
  };

  const finishRouting = ({ launchBusinessForm = false } = {}) => {
    if (isRetake) {
      navigate('/dashboard?tab=preferences', { replace: true });
      return;
    }
    if (launchBusinessForm) {
      navigate('/register-business', {
        replace: true,
        state: {
          prefill: {
            companyName: companyName.trim(),
            businessType,
            category: industry,
            mobile: normalizeIndianPhoneE164(mobile) || mobile.trim(),
            city: areaLocality.trim() || city.trim() || 'Coimbatore',
            contactName: fullName.trim()
          }
        }
      });
      return;
    }
    if ([USER_ROLES.ADMIN, USER_ROLES.STAFF].includes(user?.role)) {
      navigate('/admin', { replace: true });
    } else if (user?.role === USER_ROLES.OWNER) {
      navigate('/business-dashboard', { replace: true });
    } else {
      navigate('/', { replace: true });
    }
  };

  const buildProfilePayload = ({ completed = true } = {}) => {
    const cleanPhone = normalizeIndianPhoneE164(mobile) || user?.mobile || '';
    const cleanName = fullName.trim() || user?.fullName || '';
    const resolvedSeg = resolveAccountSegment(userIntent);
    const hasMinimalContact = Boolean(cleanName && normalizeIndianPhoneE164(cleanPhone));

    return {
      fullName: cleanName,
      mobile: cleanPhone,
      city: city.trim() || 'Coimbatore',
      areaLocality: areaLocality.trim(),
      pincode: pincode.trim(),
      accountSegment: resolvedSeg,
      userIntent: userIntent || 'customer',
      intentCompanyName: companyName.trim(),
      intentBusinessType: businessType,
      intentCategory: industry,
      customerInterests,
      discoveryScope,
      decisionPriorities,
      preferredActions,
      businessGoals,
      promotionReach,
      profession,
      professionalServices,
      serviceReach,
      professionalGoals,
      referralSource,
      referralDetail: referralDetail.trim(),
      onboardingAnswers: {
        version: 'option-b-v1',
        segment: resolvedSeg,
        userIntent: userIntent || 'customer',
        customerInterests,
        discoveryScope,
        decisionPriorities,
        preferredActions,
        businessType,
        industry,
        companyName: companyName.trim(),
        location: {
          city: city.trim() || 'Coimbatore',
          areaLocality: areaLocality.trim(),
          pincode: pincode.trim()
        },
        businessGoals,
        promotionReach,
        profession,
        professionalServices,
        serviceReach,
        professionalGoals,
        referralSource,
        completedAt: completed ? new Date().toISOString() : null
      },
      onboardingCompleted: completed,
      onboardingDismissed: true,
      profileCompleted: hasMinimalContact ? true : Boolean(user?.profileCompleted)
    };
  };

  const handleCompleteQuestionnaire = async (e) => {
    if (e) e.preventDefault();
    setFormError('');

    // Validate optional mobile & PIN formats only when typed by user
    if (mobile.trim() && !normalizeIndianPhoneE164(mobile)) {
      setFormError('Enter a valid 10-digit Indian mobile number, or leave it blank for now.');
      return;
    }
    if (pincode.trim() && !/^\d{6}$/.test(pincode.trim())) {
      setFormError('Enter a valid 6-digit PIN code, or clear it.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile(buildProfilePayload({ completed: true }));
      if (isGoogleUser && !user?.termsAcceptedAt) {
        setStepId('terms');
      } else {
        showToast({
          type: 'success',
          title: 'Preferences Saved',
          message:
            userIntent === 'business_owner' && openListingAfter
              ? 'Your business details are prefilled below.'
              : 'Welcome to KovaiGrowth! Your experience is tailored.'
        });
        finishRouting({ launchBusinessForm: userIntent === 'business_owner' && openListingAfter });
      }
    } catch (err) {
      setFormError(err?.message || 'Unable to save onboarding preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleSkipAll = async () => {
    setFormError('');
    setSaving(true);
    try {
      await updateProfile(buildProfilePayload({ completed: false }));
    } catch {
      // Allow graceful exit even if network stalls
    } finally {
      setSaving(false);
      if (isGoogleUser && !user?.termsAcceptedAt && stepId !== 'terms') {
        setStepId('terms');
      } else {
        finishRouting();
      }
    }
  };

  const handleGotItTerms = async () => {
    setSaving(true);
    try {
      await updateProfile({
        termsAcceptedAt: new Date().toISOString(),
        onboardingDismissed: true
      });
    } catch {
      // Continue safely
    } finally {
      setSaving(false);
      showToast({
        type: 'success',
        title: 'Welcome to KovaiGrowth',
        message: 'Explore Coimbatore businesses and connect directly.'
      });
      finishRouting({ launchBusinessForm: userIntent === 'business_owner' && openListingAfter });
    }
  };

  const handleSelectQ1 = (opt) => {
    setFormError('');
    setUserIntent(opt.id);
    if (opt.id === 'promotions' && !customerInterests.includes('Everything')) {
      setPreferredActions((prev) =>
        prev.includes('Discover offers and promotions')
          ? prev
          : [...prev, 'Discover offers and promotions']
      );
    }
    if (opt.id === 'business_owner') setStepId('b2');
    else if (opt.id === 'professional') setStepId('c2');
    else setStepId('a2');
  };

  const addCustomProfessionalService = () => {
    const clean = customServiceInput.trim();
    if (!clean) return;
    if (!professionalServices.includes(clean)) {
      setProfessionalServices((prev) => [...prev, clean]);
    }
    setCustomServiceInput('');
  };

  const needsIdentityInputs = !user?.fullName || !normalizeIndianPhoneE164(user?.mobile || '');
  const proSuggestions = PATH_C_SERVICE_SUGGESTIONS[profession] || PATH_C_SERVICE_SUGGESTIONS.Other;

  if (authLoading && !user) {
    return (
      <div className="onb-backdrop">
        <div className="p-4 text-center text-muted small">
          Preparing your KovaiGrowth setup...
        </div>
      </div>
    );
  }

  const railMilestones = isGoogleUser && !user?.termsAcceptedAt
    ? [
        { key: 'purpose', label: 'Purpose', active: stepId === 'q1', done: stepId !== 'q1' },
        {
          key: 'questions',
          label: pathTitle,
          active: !['q1', 'final', 'terms'].includes(stepId),
          done: ['final', 'terms'].includes(stepId)
        },
        { key: 'final', label: 'Discovery Source', active: stepId === 'final', done: stepId === 'terms' },
        { key: 'terms', label: 'Policy Notice', active: stepId === 'terms', done: false }
      ]
    : [
        { key: 'purpose', label: 'Purpose', active: stepId === 'q1', done: stepId !== 'q1' },
        {
          key: 'questions',
          label: pathTitle,
          active: !['q1', 'final', 'terms'].includes(stepId),
          done: stepId === 'final'
        },
        { key: 'final', label: 'Discovery Source', active: stepId === 'final', done: false }
      ];

  return (
    <div className="onb-backdrop">
      <div
        className="onb-shell"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-modal-title"
        data-aos="zoom-in"
      >
        <aside className="onb-rail">
          <div>
            <div className="d-flex align-items-center gap-2">
              <BrandMark size={24} light />
              <span className="fw-700" style={{ color: '#FFFFFF', fontSize: '1.08rem' }}>
                Kovai<span style={{ color: 'var(--color-accent)' }}>Growth</span>
              </span>
            </div>

            <div className="mt-4">
              <div className="d-flex justify-content-between align-items-center text-xs" style={{ color: 'rgba(255,255,255,0.84)' }}>
                <span>Step {currentIdx + 1} of {totalSteps}</span>
                <span>{progressPct}%</span>
              </div>
              <div className="onb-progress-track">
                <div className="onb-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </div>

            <div className="onb-step-list">
              {railMilestones.map((m, idx) => (
                <div
                  key={m.key}
                  className={`onb-step-item ${m.active ? 'is-active' : ''} ${m.done ? 'is-done' : ''}`}
                >
                  <span className="onb-step-icon">
                    {m.done ? <Check size={14} /> : idx + 1}
                  </span>
                  <div className="fw-600" style={{ fontSize: '0.84rem' }}>
                    {m.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            className="pt-3"
            style={{ borderTop: '1px solid rgba(255, 255, 255, 0.14)', fontSize: '0.78rem', color: 'rgba(255, 255, 255, 0.8)' }}
          >
            <div className="fw-600 text-white mb-1">
              {isGoogleUser ? 'Signed in with Google' : 'Account Onboarding'}
            </div>
            <div className="text-truncate">
              {user?.email || user?.mobile || user?.fullName || 'KovaiGrowth Member'}
            </div>
            <div className="mt-1" style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.65)' }}>
              Editable anytime in Profile Preferences
            </div>
          </div>
        </aside>

        <section className="onb-canvas">
          {stepId === 'q1' && (
            <div key="step-q1" data-aos="fade-up">
              <span className="onb-q-badge">Question 01 Common</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1" style={{ color: 'var(--color-text-primary)' }}>
                Welcome to KovaiGrowth!
              </h1>
              <p className="text-sm text-muted mb-0">
                What brings you to KovaiGrowth today? Select the option that best describes your purpose.
              </p>

              <div className="onb-options-grid">
                {ONBOARDING_Q1_OPTIONS.map((opt) => {
                  const IconComp = Q1_ICONS[opt.id] || Search;
                  const isSel = userIntent === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`onb-choice-card ${isSel ? 'is-selected' : ''}`}
                      onClick={() => handleSelectQ1(opt)}
                    >
                      <span className="onb-choice-icon" aria-hidden="true">
                        <IconComp size={19} />
                      </span>
                      <div>
                        <div className="fw-700 text-sm mb-1" style={{ color: 'var(--color-text-primary)', lineHeight: 1.3 }}>
                          {opt.title}
                        </div>
                        <div className="text-xs text-muted" style={{ lineHeight: 1.45 }}>
                          {opt.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="d-flex justify-content-between align-items-center pt-4 mt-4 border-top">
                <span className="text-xs text-muted">Pick an option to continue</span>
                <button type="button" className="btn btn-ghost btn-sm" disabled={saving} onClick={handleSkipAll}>
                  Skip onboarding
                </button>
              </div>
            </div>
          )}

          {/* PATH A — GENERAL CUSTOMERS */}
          {stepId === 'a2' && (
            <div key="step-a2" data-aos="fade-up">
              <span className="onb-q-badge">Question 02 Customer Interests</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                What are you most interested in finding?
              </h1>
              <p className="text-sm text-muted mb-0">Select one or more categories you explore most often.</p>

              <div className="onb-chip-wrap">
                {PATH_A_INTEREST_OPTIONS.map((item) => {
                  const selected = customerInterests.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      className={`onb-chip ${selected ? 'is-selected' : ''}`}
                      onClick={() => {
                        if (item === 'Everything') {
                          setCustomerInterests(selected ? [] : ['Everything']);
                        } else {
                          const filtered = customerInterests.filter((x) => x !== 'Everything');
                          setCustomerInterests(toggleArrayItem(filtered, item));
                        }
                      }}
                    >
                      {selected && <Check size={14} />}
                      <span>{item}</span>
                    </button>
                  );
                })}
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-4 mt-4 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {stepId === 'a3' && (
            <div key="step-a3" data-aos="fade-up">
              <span className="onb-q-badge">Question 03 Discovery Scope</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                How do you prefer to discover businesses?
              </h1>
              <p className="text-sm text-muted mb-0">Choose your preferred search range across Coimbatore and beyond.</p>

              <div className="onb-options-grid">
                {PATH_A_DISCOVERY_OPTIONS.map((opt) => {
                  const selected = discoveryScope === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`onb-choice-card ${selected ? 'is-selected' : ''}`}
                      onClick={() => {
                        setDiscoveryScope(opt);
                        advanceToStep('a4');
                      }}
                    >
                      <span className="onb-choice-icon" aria-hidden="true">
                        <MapPin size={18} />
                      </span>
                      <div className="fw-600 text-sm align-self-center" style={{ color: 'var(--color-text-primary)' }}>
                        {opt}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-4 mt-4 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {stepId === 'a4' && (
            <div key="step-a4" data-aos="fade-up">
              <span className="onb-q-badge">Question 04 Decision Priorities</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                What matters most when choosing a business?
              </h1>
              <p className="text-sm text-muted mb-0">Select all factors you look at before contacting a supplier or shop.</p>

              <div className="onb-chip-wrap">
                {PATH_A_PRIORITY_OPTIONS.map((opt) => {
                  const selected = decisionPriorities.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`onb-chip ${selected ? 'is-selected' : ''}`}
                      onClick={() => setDecisionPriorities((prev) => toggleArrayItem(prev, opt))}
                    >
                      {selected && <Check size={14} />}
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-4 mt-4 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {stepId === 'a5' && (
            <div key="step-a5" data-aos="fade-up">
              <span className="onb-q-badge">Question 05 Preferred Actions</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                What would you like to do on KovaiGrowth?
              </h1>
              <p className="text-sm text-muted mb-0">Pick the actions you expect to use most frequently.</p>

              <div className="onb-chip-wrap">
                {PATH_A_ACTION_OPTIONS.map((opt) => {
                  const selected = preferredActions.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`onb-chip ${selected ? 'is-selected' : ''}`}
                      onClick={() => setPreferredActions((prev) => toggleArrayItem(prev, opt))}
                    >
                      {selected && <Check size={14} />}
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-4 mt-4 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {/* PATH B — BUSINESS OWNERS */}
          {stepId === 'b2' && (
            <div key="step-b2" data-aos="fade-up">
              <span className="onb-q-badge">Question 02 Business Type</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                What type of business do you own?
              </h1>
              <p className="text-sm text-muted mb-0">Select your primary business structure.</p>

              <div className="onb-options-grid">
                {PATH_B_BUSINESS_TYPES.map((type) => {
                  const selected = businessType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      className={`onb-choice-card ${selected ? 'is-selected' : ''}`}
                      onClick={() => {
                        setBusinessType(type);
                        advanceToStep(skipIndustryStep ? 'b4' : 'b3');
                      }}
                    >
                      <span className="onb-choice-icon" aria-hidden="true">
                        <Building2 size={18} />
                      </span>
                      <div className="fw-600 text-sm align-self-center" style={{ color: 'var(--color-text-primary)' }}>
                        {type}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-4 mt-4 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {stepId === 'b3' && (
            <div key="step-b3" data-aos="fade-up">
              <span className="onb-q-badge">Question 03 Industry</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                Which industry does your business belong to?
              </h1>
              <p className="text-sm text-muted mb-0">Pick your closest sector so local buyers find you accurately.</p>

              <div className="onb-chip-wrap">
                {PATH_B_INDUSTRIES.map((ind) => {
                  const selected = industry === ind;
                  return (
                    <button
                      key={ind}
                      type="button"
                      className={`onb-chip ${selected ? 'is-selected' : ''}`}
                      onClick={() => {
                        setIndustry(ind);
                        advanceToStep('b4');
                      }}
                    >
                      {selected && <Check size={14} />}
                      <span>{ind}</span>
                    </button>
                  );
                })}
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-4 mt-4 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {stepId === 'b4' && (
            <div key="step-b4" data-aos="fade-up">
              <span className="onb-q-badge">Question 04 Business Location</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                Where is your business located?
              </h1>
              <p className="text-sm text-muted mb-3">
                Confirm your city, locality, and PIN code (pre-filled where available).
              </p>

              <div className="form-group mb-2">
                <label className="form-label" htmlFor="onb-b-comp">Business / Firm Name (Optional)</label>
                <input
                  id="onb-b-comp"
                  type="text"
                  className="form-control"
                  placeholder="e.g. Sri Murugan Textiles"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>

              <div className="row g-2 mb-2">
                <div className="col-12 col-sm-6">
                  <label className="form-label" htmlFor="onb-b-city">City</label>
                  <input
                    id="onb-b-city"
                    type="text"
                    className="form-control"
                    placeholder="Coimbatore"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <div className="col-12 col-sm-6">
                  <label className="form-label" htmlFor="onb-b-area">Area / Locality</label>
                  <input
                    id="onb-b-area"
                    type="text"
                    list="onb-area-list"
                    className="form-control"
                    placeholder="e.g. Peelamedu, RS Puram"
                    value={areaLocality}
                    onChange={(e) => setAreaLocality(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group mb-2" style={{ maxWidth: 240 }}>
                <label className="form-label" htmlFor="onb-b-pin">PIN code</label>
                <input
                  id="onb-b-pin"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  className="form-control"
                  placeholder="e.g. 641004"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-4 mt-3 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {stepId === 'b5' && (
            <div key="step-b5" data-aos="fade-up">
              <span className="onb-q-badge">Question 05 Business Goals</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                What are your main business goals?
              </h1>
              <p className="text-sm text-muted mb-0">Select all outcomes you want to achieve on KovaiGrowth.</p>

              <div className="onb-chip-wrap">
                {PATH_B_GOALS.map((goal) => {
                  const selected = businessGoals.includes(goal);
                  return (
                    <button
                      key={goal}
                      type="button"
                      className={`onb-chip ${selected ? 'is-selected' : ''}`}
                      onClick={() => setBusinessGoals((prev) => toggleArrayItem(prev, goal))}
                    >
                      {selected && <Check size={14} />}
                      <span>{goal}</span>
                    </button>
                  );
                })}
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-4 mt-4 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {stepId === 'b6' && (
            <div key="step-b6" data-aos="fade-up">
              <span className="onb-q-badge">Question 06 Promotion Reach</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                How would you like to promote your business?
              </h1>
              <p className="text-sm text-muted mb-0">Select your target customer geography.</p>

              <div className="onb-options-grid">
                {PATH_B_PROMOTION_REACH.map((opt) => {
                  const selected = promotionReach === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`onb-choice-card ${selected ? 'is-selected' : ''}`}
                      onClick={() => setPromotionReach(opt)}
                    >
                      <span className="onb-choice-icon" aria-hidden="true">
                        <Store size={18} />
                      </span>
                      <div className="fw-600 text-sm align-self-center" style={{ color: 'var(--color-text-primary)' }}>
                        {opt}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="form-check mt-3">
                <input
                  id="onb-open-listing-after"
                  type="checkbox"
                  className="form-check-input"
                  checked={openListingAfter}
                  onChange={(e) => setOpenListingAfter(e.target.checked)}
                />
                <label className="form-check-label small text-secondary" htmlFor="onb-open-listing-after">
                  Take me to List Your Business right after onboarding
                </label>
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-3 mt-3 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {/* PATH C — WORKING PROFESSIONALS */}
          {stepId === 'c2' && (
            <div key="step-c2" data-aos="fade-up">
              <span className="onb-q-badge">Question 02 Profession</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                What is your profession?
              </h1>
              <p className="text-sm text-muted mb-0">Select your primary practice or professional title.</p>

              <div className="onb-chip-wrap">
                {PATH_C_PROFESSIONS.map((prof) => {
                  const selected = profession === prof;
                  return (
                    <button
                      key={prof}
                      type="button"
                      className={`onb-chip ${selected ? 'is-selected' : ''}`}
                      onClick={() => {
                        setProfession(prof);
                        advanceToStep('c3');
                      }}
                    >
                      {selected && <Check size={14} />}
                      <span>{prof}</span>
                    </button>
                  );
                })}
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-4 mt-4 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {stepId === 'c3' && (
            <div key="step-c3" data-aos="fade-up">
              <span className="onb-q-badge">Question 03 Services Offered</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                What services do you provide?
              </h1>
              <p className="text-sm text-muted mb-0">Select suggested services or type your own specialization.</p>

              <div className="onb-chip-wrap">
                {Array.from(new Set([...proSuggestions, ...professionalServices])).map((srv) => {
                  const selected = professionalServices.includes(srv);
                  return (
                    <button
                      key={srv}
                      type="button"
                      className={`onb-chip ${selected ? 'is-selected' : ''}`}
                      onClick={() => setProfessionalServices((prev) => toggleArrayItem(prev, srv))}
                    >
                      {selected && <Check size={14} />}
                      <span>{srv}</span>
                    </button>
                  );
                })}
              </div>

              <div className="input-group mt-3" style={{ maxWidth: 420 }}>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Add custom service (e.g. GST Audit, Orthopaedics)"
                  value={customServiceInput}
                  onChange={(e) => setCustomServiceInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomProfessionalService();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={addCustomProfessionalService}
                >
                  <Plus size={15} /> Add
                </button>
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-4 mt-4 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {stepId === 'c4' && (
            <div key="step-c4" data-aos="fade-up">
              <span className="onb-q-badge">Question 04 Service Area</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                Where do you offer your services?
              </h1>
              <p className="text-sm text-muted mb-0">Select your consultation or client coverage region.</p>

              <div className="onb-options-grid">
                {PATH_C_SERVICE_REACH.map((opt) => {
                  const selected = serviceReach === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`onb-choice-card ${selected ? 'is-selected' : ''}`}
                      onClick={() => {
                        setServiceReach(opt);
                        advanceToStep('c5');
                      }}
                    >
                      <span className="onb-choice-icon" aria-hidden="true">
                        <MapPin size={18} />
                      </span>
                      <div className="fw-600 text-sm align-self-center" style={{ color: 'var(--color-text-primary)' }}>
                        {opt}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="row g-2 mt-3">
                <div className="col-12 col-sm-4">
                  <label className="form-label" htmlFor="onb-c-city">City</label>
                  <input
                    id="onb-c-city"
                    type="text"
                    className="form-control"
                    placeholder="Coimbatore"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <div className="col-12 col-sm-4">
                  <label className="form-label" htmlFor="onb-c-area">Area / Locality (Optional)</label>
                  <input
                    id="onb-c-area"
                    type="text"
                    list="onb-area-list"
                    className="form-control"
                    placeholder="e.g. RS Puram"
                    value={areaLocality}
                    onChange={(e) => setAreaLocality(e.target.value)}
                  />
                </div>
                <div className="col-12 col-sm-4">
                  <label className="form-label" htmlFor="onb-c-pin">PIN code (Optional)</label>
                  <input
                    id="onb-c-pin"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="form-control"
                    placeholder="641002"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </div>
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-3 mt-3 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {stepId === 'c5' && (
            <div key="step-c5" data-aos="fade-up">
              <span className="onb-q-badge">Question 05 Professional Goals</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                What are you looking to achieve?
              </h1>
              <p className="text-sm text-muted mb-0">Select all outcomes that matter most for your practice or work.</p>

              <div className="onb-chip-wrap">
                {PATH_C_GOALS.map((goal) => {
                  const selected = professionalGoals.includes(goal);
                  return (
                    <button
                      key={goal}
                      type="button"
                      className={`onb-chip ${selected ? 'is-selected' : ''}`}
                      onClick={() => setProfessionalGoals((prev) => toggleArrayItem(prev, goal))}
                    >
                      {selected && <Check size={14} />}
                      <span>{goal}</span>
                    </button>
                  );
                })}
              </div>

              <div className="d-flex justify-content-between align-items-center gap-2 pt-4 mt-4 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={nextStep}>Skip</button>
                  <button type="button" className="btn btn-primary" onClick={nextStep}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {/* FINAL COMMON QUESTION */}
          {stepId === 'final' && (
            <form key="step-final" onSubmit={handleCompleteQuestionnaire} data-aos="fade-up" noValidate>
              <span className="onb-q-badge">Final Question</span>
              <h1 id="onboarding-modal-title" className="h4 fw-700 mb-1">
                How did you hear about KovaiGrowth?
              </h1>
              <p className="text-sm text-muted mb-0">
                Help us understand how people discover KovaiGrowth across Coimbatore.
              </p>

              {formError && (
                <p className="form-error mt-2 mb-0" role="status">
                  {formError}
                </p>
              )}

              <div className="onb-chip-wrap">
                {ONBOARDING_HEARD_FROM_OPTIONS.map((src) => {
                  const selected = referralSource === src;
                  return (
                    <button
                      key={src}
                      type="button"
                      className={`onb-chip ${selected ? 'is-selected' : ''}`}
                      onClick={() => setReferralSource(src)}
                    >
                      {selected && <Check size={14} />}
                      <span>{src}</span>
                    </button>
                  );
                })}
              </div>

              {['Business Referral', 'Field Staff Visit', 'Telecaller / Phone Call', 'Other'].includes(referralSource) && (
                <div className="form-group mt-3 mb-0" style={{ maxWidth: 420 }}>
                  <label className="form-label" htmlFor="onb-ref-detail">
                    Name / Source Details (Optional)
                  </label>
                  <input
                    id="onb-ref-detail"
                    type="text"
                    className="form-control"
                    placeholder="Referral person, business, or channel name"
                    value={referralDetail}
                    onChange={(e) => setReferralDetail(e.target.value)}
                  />
                </div>
              )}

              {needsIdentityInputs && (
                <div className="row g-2 mt-3 pt-3 border-top">
                  <div className="col-12 col-sm-6">
                    <label className="form-label" htmlFor="onb-final-name">Your Name (Optional)</label>
                    <div className="input-group">
                      <span className="input-group-text bg-light text-secondary">
                        <User size={14} className="text-primary" />
                      </span>
                      <input
                        id="onb-final-name"
                        type="text"
                        className="form-control"
                        placeholder="Full name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="col-12 col-sm-6">
                    <label className="form-label" htmlFor="onb-final-mobile">Contact Mobile (Optional)</label>
                    <div className="input-group">
                      <span className="input-group-text bg-light fw-600 text-secondary" style={{ fontSize: '0.84rem' }}>
                        <Phone size={13} className="me-1 text-primary" /> +91
                      </span>
                      <input
                        id="onb-final-mobile"
                        type="tel"
                        inputMode="numeric"
                        maxLength={14}
                        className="form-control"
                        placeholder="98422 12345"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="d-flex justify-content-between align-items-center gap-2 pt-4 mt-4 border-top">
                <button type="button" className="btn btn-outline btn-sm d-inline-flex align-items-center gap-1" onClick={prevStep}>
                  <ArrowLeft size={14} /> Back
                </button>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" disabled={saving} onClick={handleSkipAll}>
                    Skip
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : isGoogleUser && !user?.termsAcceptedAt ? 'Save & Review Policy' : 'Finish Setup'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* GOOGLE-ONLY POLICY NOTICE */}
          {stepId === 'terms' && isGoogleUser && (
            <div key="step-terms-google" data-aos="fade-up">
              <div className="d-flex align-items-center gap-2 text-xs fw-700 mb-2" style={{ color: 'var(--color-primary)' }}>
                <ShieldCheck size={16} />
                <span>Google Account Confirmation</span>
              </div>

              <h1
                id="onboarding-modal-title"
                className="h4 fw-700 mb-2"
                style={{ color: 'var(--color-text-primary)', lineHeight: 1.35 }}
              >
                Updates to our Terms of Service and Acceptable Use Policy
              </h1>

              <p className="text-sm text-muted mb-3" style={{ lineHeight: 1.6 }}>
                We&apos;re updating our Terms of Service and Acceptable Use Policy. Now&apos;s a great chance to review them.
              </p>

              <div className="onb-policy-grid">
                <div className="onb-policy-box">
                  <div>
                    <div className="d-flex align-items-center gap-2 fw-700 text-sm mb-1" style={{ color: 'var(--color-text-primary)' }}>
                      <Briefcase size={15} className="text-primary" />
                      <span>Terms of Service</span>
                    </div>
                    <p className="text-xs text-muted mb-0" style={{ lineHeight: 1.5 }}>
                      Covers directory usage, buyer enquiries, verified listings, and business owner responsibilities.
                    </p>
                  </div>
                  <Link to="/terms-and-conditions" target="_blank" rel="noreferrer" className="text-xs fw-700">
                    Review Terms of Service
                  </Link>
                </div>

                <div className="onb-policy-box">
                  <div>
                    <div className="d-flex align-items-center gap-2 fw-700 text-sm mb-1" style={{ color: 'var(--color-text-primary)' }}>
                      <FileText size={15} className="text-primary" />
                      <span>Acceptable Use &amp; Privacy</span>
                    </div>
                    <p className="text-xs text-muted mb-0" style={{ lineHeight: 1.5 }}>
                      Explains consent, mobile number protection, enquiry handling, and fair use across KovaiGrowth.
                    </p>
                  </div>
                  <Link to="/privacy-policy" target="_blank" rel="noreferrer" className="text-xs fw-700">
                    Review Acceptable Use &amp; Privacy
                  </Link>
                </div>
              </div>

              <div className="d-flex justify-content-end align-items-center gap-2 pt-3 border-top">
                <button
                  type="button"
                  className="btn btn-primary fw-600 px-4"
                  style={{ minHeight: 44 }}
                  disabled={saving}
                  onClick={handleGotItTerms}
                >
                  {saving ? 'Continuing...' : 'Got it'}
                </button>
              </div>
            </div>
          )}

          <datalist id="onb-area-list">
            {COIMBATORE_AREAS.map((area) => (
              <option key={area.name} value={area.name} />
            ))}
          </datalist>
        </section>
      </div>
    </div>
  );
}
