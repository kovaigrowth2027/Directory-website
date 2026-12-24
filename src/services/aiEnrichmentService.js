import { KEYWORD_LIMITS } from '../utils/constants';
import { isValidEmail, isValidPhone, isValidPincode } from '../utils/validationHelper';
import { aiSearchService } from './aiSearchService';

/**
 * Frontend AI Enrichment, Keyword Generator, Lead Intent Scoring, and Admin Trust Scorer.
 * Structured to swap smoothly into Supabase Edge Functions + LLM APIs later.
 */
export const aiEnrichmentService = {
  generateListingDraft({
    companyName = '',
    businessType = 'Manufacturer',
    area = 'Coimbatore',
    selectedCategoryNames = [],
    productNames = [],
    allCategories = []
  }) {
    // TODO: Future server-side AI upgrade — call a Supabase Edge Function here:
    //   const { data } = await supabase.functions.invoke('ai-listing-draft', {
    //     body: { companyName, businessType, area, selectedCategoryNames, productNames }
    //   });
    // Keeping local template & keyword tier generator below until Edge Function is deployed.
    const cleanName = companyName.trim() || 'Coimbatore Enterprise';
    const cleanArea = area.trim() || 'Coimbatore';

    // Infer matching categories if none selected yet
    const inferredIntent = aiSearchService.parseSearchIntent(
      `${cleanName} ${productNames.join(' ')}`,
      allCategories
    );
    const suggestedCategoryIds =
      inferredIntent.matchedCategoryIds.length > 0
        ? inferredIntent.matchedCategoryIds.slice(0, 3)
        : allCategories.slice(0, 1).map((c) => c.id);

    const effectiveCatNames =
      selectedCategoryNames.length > 0
        ? selectedCategoryNames
        : allCategories
            .filter((c) => suggestedCategoryIds.includes(c.id))
            .map((c) => c.name);

    const primaryDomain = effectiveCatNames[0] || 'Commercial Services';
    const cleanProducts = productNames.map((p) => p.trim()).filter(Boolean);
    const prodHighlight =
      cleanProducts.length > 0 ? cleanProducts.join(', ') : primaryDomain;

    const shortProfile = `${businessType} specializing in ${prodHighlight} serving ${cleanArea} and Coimbatore.`;
    const description = `${cleanName} is a ${businessType.toLowerCase()} operating from ${cleanArea}, Coimbatore, offering reliable ${prodHighlight} for commercial and industrial buyers. Known for consistent quality, transparent pricing, and timely delivery across Coimbatore.`;

    // Generate Primary (max 3), Secondary (max 5), Third (max 10) Keywords
    const primary = Array.from(
      new Set([
        ...effectiveCatNames.slice(0, 2),
        cleanProducts[0] || `${primaryDomain} Coimbatore`
      ])
    )
      .filter(Boolean)
      .slice(0, KEYWORD_LIMITS.primary);

    const secondary = Array.from(
      new Set([
        ...cleanProducts.slice(0, 3),
        `${primaryDomain} ${cleanArea}`,
        `${businessType} Coimbatore`,
        cleanArea
      ])
    )
      .filter((k) => k && !primary.includes(k))
      .slice(0, KEYWORD_LIMITS.secondary);

    const third = Array.from(
      new Set([
        `${cleanName.split(' ')[0]} ${cleanArea}`,
        `${primaryDomain} Suppliers Coimbatore`,
        `Verified ${primaryDomain}`,
        `${cleanArea} Industrial Estate`,
        'Coimbatore B2B',
        'Direct Enquiry Coimbatore'
      ])
    )
      .filter((k) => k && !primary.includes(k) && !secondary.includes(k))
      .slice(0, KEYWORD_LIMITS.third);

    return {
      shortProfile,
      description,
      suggestedCategoryIds,
      keywords: { primary, secondary, third }
    };
  },

  scoreEnquiryLead({ subject = '', message = '', productName = '' }) {
    // TODO: Future server-side AI upgrade — call a Supabase Edge Function here:
    //   const { data } = await supabase.functions.invoke('ai-score-enquiry', {
    //     body: { subject, message, productName }
    //   });
    const text = `${subject} ${message} ${productName}`.toLowerCase();
    let score = 50;
    const tags = [];

    if (/\b(rfq|quote|quotation|price|cost|rate|budget)\b/i.test(text)) {
      score += 18;
      tags.push('Price Quote');
    }
    if (/\b(\d+\s*(nos|pieces|pcs|units|kg|tons|boxes|coils|sets)|bulk|monthly|batch|container)\b/i.test(text)) {
      score += 20;
      tags.push('Bulk Quantity');
    }
    if (/\b(urgent|immediately|today|asap|quick|priority)\b/i.test(text)) {
      score += 12;
      tags.push('Urgent');
    }
    if (productName) {
      score += 6;
    }
    if (text.trim().length > 80) {
      score += 6;
    }

    const bounded = Math.min(99, score);
    const aiPriority =
      bounded >= 80
        ? 'High Intent'
        : bounded >= 65
        ? 'Medium Intent'
        : 'Standard';

    return {
      aiLeadScore: bounded,
      aiPriority,
      aiTags: tags.length > 0 ? tags : ['General Enquiry']
    };
  },

  analyzeListingTrust(company, allCompanies = []) {
    const checks = [];
    let score = 0;

    if (company.name && company.shortProfile && company.description) {
      score += 20;
      checks.push({ label: 'Complete Profile & Description', ok: true });
    } else {
      checks.push({ label: 'Incomplete Profile / Description', ok: false });
    }

    if (isValidPhone(company.phone) && isValidEmail(company.email)) {
      score += 20;
      checks.push({ label: 'Valid Phone & Email Format', ok: true });
    } else {
      checks.push({ label: 'Missing/Unverified Phone or Email', ok: false });
    }

    const primaryBranch = company.primaryBranch || company.branches?.[0];
    if (primaryBranch?.addressLine && isValidPincode(primaryBranch?.pincode)) {
      score += 15;
      checks.push({ label: 'Valid Coimbatore Address & Pincode', ok: true });
    } else {
      checks.push({ label: 'Missing Address or Pincode', ok: false });
    }

    if ((company.products?.length || 0) > 0) {
      score += 15;
      checks.push({ label: `${company.products.length} Product/Service Listed`, ok: true });
    } else {
      checks.push({ label: 'No Products/Services Listed', ok: false });
    }

    if ((company.certifications?.length || 0) > 0) {
      score += 15;
      checks.push({ label: `${company.certifications.length} Certification(s) Provided`, ok: true });
    } else {
      checks.push({ label: 'No Certificates Uploaded', ok: false });
    }

    const hasKeywords = (company.keywords?.primary?.length || 0) > 0;
    if (hasKeywords) {
      score += 5;
    }

    // Duplicate phone or near-duplicate name check
    const normPhone = String(company.phone || '').replace(/\D/g, '').slice(-10);
    const duplicate = allCompanies.find(
      (other) =>
        other.id !== company.id &&
        ((normPhone.length === 10 &&
          String(other.phone || '').replace(/\D/g, '').slice(-10) === normPhone) ||
          other.name.toLowerCase().trim() === company.name.toLowerCase().trim())
    );

    if (!duplicate) {
      score += 10;
      checks.push({ label: 'No Duplicate Listing Detected', ok: true });
    } else {
      checks.push({ label: `Possible Duplicate: ${duplicate.name}`, ok: false });
    }

    return {
      score: Math.min(100, score),
      checks,
      hasDuplicateWarning: Boolean(duplicate)
    };
  }
};
