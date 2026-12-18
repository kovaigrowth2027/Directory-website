import { COIMBATORE_AREAS } from '../utils/constants';

/**
 * Natural-language query intent parser & semantic keyword matcher (Frontend Phase 1).
 * Structured so Phase 2 can invoke Supabase pgvector / LLM intent extraction without UI edits.
 */

const SYNONYM_TO_CATEGORY_NAMES = [
  { terms: ['cnc', 'machining', 'turning', 'vmc', 'loom', 'spinning', 'impeller', 'pump', 'lathe'], categories: ['Machineries - Textiles', 'Service'] },
  { terms: ['dyeing', 'bleaching', 'compacting', 'embroidery', 'finishing', 'wash'], categories: ['Garment Process'] },
  { terms: ['garment', 'apparel', 'tshirt', 't-shirt', 'polo', 'knitwear', 'hoodie', 'uniform'], categories: ['Garments Mfrs.', 'Textiles'] },
  { terms: ['rack', 'table', 'furniture', 'fixture', 'shelf'], categories: ['Garment Furnitures'] },
  { terms: ['button', 'zipper', 'label', 'hangtag', 'box', 'carton', 'corrugated', 'packaging'], categories: ['Garments Materials', 'Business'] },
  { terms: ['yarn', 'cotton yarn', 'melange', 'viscose', 'thread'], categories: ['Yarn', 'Textiles'] },
  { terms: ['cement', 'steel', 'lock', 'hardware', 'brick', 'tile', 'peb', 'truss', 'boiler'], categories: ['Building Materials', 'Constructions'] },
  { terms: ['hospital', 'clinic', 'icu', 'doctor', 'surgeon', 'medical', 'pharmacy', 'diagnostic', 'lab', 'surgical'], categories: ['Hospitals', 'Doctors', 'Clinical Labs', 'Medicals', 'Surgical Equipments'] },
  { terms: ['ev', 'auto', 'automobile', 'vehicle', 'car', 'bike', 'die-cast', 'motor', 'fastener'], categories: ['Automobiles'] },
  { terms: ['erp', 'software', 'it', 'cloud', 'pcb', 'cctv', 'biometric', 'automation', 'gst'], categories: ['Office Automation', 'Business'] },
  { terms: ['print', 'offset', 'catalog', 'brochure', 'banner', 'hoarding', 'ad', 'branding'], categories: ['Media & Printing', 'Advertisement'] },
  { terms: ['transport', 'logistics', 'truck', 'cold storage', 'reefer', 'freight', 'parcel', 'cargo'], categories: ['Transport'] },
  { terms: ['spice', 'turmeric', 'chilli', 'oil', 'food', 'bakery', 'snack', 'edible', 'eatable'], categories: ['Edibles', 'Eatables'] },
  { terms: ['coaching', 'training', 'course', 'academy', 'college', 'school', 'cad', 'cam'], categories: ['Coaching Centers', 'Colleges', 'Schools', 'Hobbies & Training'] },
  { terms: ['bank', 'loan', 'insurance', 'share', 'finance'], categories: ['Banks', 'Loans & Shares', 'Insurance'] },
  { terms: ['hotel', 'lodge', 'room', 'stay', 'event', 'wedding'], categories: ['Lodging', 'Event'] }
];

const STOP_WORDS = new Set([
  'in', 'at', 'near', 'around', 'for', 'with', 'and', 'or', 'the', 'a', 'an', 'of',
  'to', 'need', 'looking', 'find', 'want', 'best', 'top', 'coimbatore', 'unit', 'company',
  'suppliers', 'supplier', 'manufacturer', 'manufacturers', 'shop', 'center'
]);

function hasWholeTerm(text, term) {
  const escaped = String(term || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}`, 'i').test(text);
}

export const aiSearchService = {
  parseSearchIntent(rawQuery = '', allCategories = []) {
    const clean = String(rawQuery || '').trim();
    const lower = clean.toLowerCase();

    if (!lower) {
      return {
        rawQuery: '',
        tokens: [],
        expandedTerms: [],
        extractedArea: '',
        matchedCategoryIds: [],
        matchedCategoryNames: [],
        wantsCertified: false,
        wantsOpenNow: false,
        wantsTopRated: false,
        hasAIInsights: false
      };
    }

    // 1. Detect Coimbatore locality mentions
    let extractedArea = '';
    for (const area of COIMBATORE_AREAS) {
      const nameLow = area.name.toLowerCase();
      const shortWord = nameLow.split(' ')[0];
      if (lower.includes(nameLow) || (shortWord.length > 3 && lower.includes(shortWord))) {
        extractedArea = area.name;
        break;
      }
    }

    // 2. Detect quality/urgency modifiers
    const wantsCertified = /\b(iso|certified|fssai|gots|bis|ibr|verified)\b/i.test(lower);
    const wantsOpenNow = /\b(open now|urgent|immediately|today|24x7|emergency)\b/i.test(lower);
    const wantsTopRated = /\b(top|best|trusted|rated)\b/i.test(lower);

    // 3. Tokenize meaningful terms
    const tokens = lower
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

    // 4. Expand domain synonyms & resolve categories
    const expandedSet = new Set(tokens);
    const matchedCatNames = new Set();

    SYNONYM_TO_CATEGORY_NAMES.forEach((rule) => {
      const hit = rule.terms.some((term) => hasWholeTerm(lower, term));
      if (hit) {
        rule.categories.forEach((cName) => matchedCatNames.add(cName));
        rule.terms.forEach((t) => {
          if (hasWholeTerm(lower, t)) expandedSet.add(t);
        });
      }
    });

    // Also match direct category names
    allCategories.forEach((cat) => {
      const catLow = cat.name.toLowerCase();
      if (hasWholeTerm(lower, catLow) || tokens.some((t) => t.length >= 4 && catLow.includes(t))) {
        matchedCatNames.add(cat.name);
      }
    });

    const matchedCategoryIds = allCategories
      .filter((cat) => matchedCatNames.has(cat.name))
      .map((cat) => cat.id);

    const hasAIInsights =
      Boolean(extractedArea) ||
      matchedCategoryIds.length > 0 ||
      wantsCertified ||
      wantsOpenNow ||
      wantsTopRated ||
      tokens.length > 1;

    return {
      rawQuery: clean,
      tokens,
      expandedTerms: Array.from(expandedSet),
      extractedArea,
      matchedCategoryIds,
      matchedCategoryNames: Array.from(matchedCatNames),
      wantsCertified,
      wantsOpenNow,
      wantsTopRated,
      hasAIInsights
    };
  },

  /**
   * Scores a company against parsed intent & explicit query, prioritizing:
   * Primary Keywords (weight 30) > Secondary Keywords (weight 20) > Third Keywords (weight 10)
   * plus name, profile, products, categories, and Coimbatore area match.
   */
  scoreCompanyMatch(company, intent) {
    if (!intent || !intent.rawQuery) {
      return {
        matched: true,
        score: 0,
        keywordTier: null,
        keywordTierWeight: 0,
        matchReasons: []
      };
    }

    const qLower = intent.rawQuery.toLowerCase();
    const tokens = intent.tokens;
    const matchReasons = [];

    let bestKeywordTier = null;
    let keywordTierWeight = 0;
    let score = 0;

    const domainTokens = tokens.filter(
      (t) =>
        !/^(iso|certified|fssai|gots|bis|ibr|verified|open|now|urgent|today|24x7|top|best|trusted|rated)$/i.test(t) &&
        (!intent.extractedArea || !intent.extractedArea.toLowerCase().includes(t))
    );

    const matchKeywordList = (list = [], tierName, tierWeight, basePoints) => {
      for (const kw of list) {
        const kwLow = String(kw || '').toLowerCase();
        if (!kwLow) continue;
        const exactHit = kwLow.includes(qLower) || qLower.includes(kwLow);
        const tokenHit = domainTokens.some((t) => hasWholeTerm(kwLow, t));
        if (exactHit || tokenHit) {
          score += exactHit ? basePoints * 1.5 : basePoints;
          if (tierWeight > keywordTierWeight) {
            keywordTierWeight = tierWeight;
            bestKeywordTier = tierName;
          }
          if (!matchReasons.some((r) => r.includes(kw))) {
            matchReasons.push(`${tierName.toUpperCase()} KW: ${kw}`);
          }
        }
      }
    };

    // 1. 3-Tier Keyword Scoring (Primary > Secondary > Third)
    matchKeywordList(company.keywords?.primary, 'primary', 3, 30);
    matchKeywordList(company.keywords?.secondary, 'secondary', 2, 20);
    matchKeywordList(company.keywords?.third, 'third', 1, 10);

    // 2. Company Name / Profile / Description
    const nameLow = company.name.toLowerCase();
    const profLow = `${company.shortProfile} ${company.description}`.toLowerCase();
    if (nameLow.includes(qLower) || domainTokens.some((t) => hasWholeTerm(nameLow, t))) {
      score += 24;
      matchReasons.push('Name match');
    } else if (profLow.includes(qLower) || domainTokens.some((t) => hasWholeTerm(profLow, t))) {
      score += 14;
    }

    // 3. Products & Services
    const matchedProducts = company.products.filter(
      (p) =>
        p.name.toLowerCase().includes(qLower) ||
        domainTokens.some(
          (t) => hasWholeTerm(p.name, t) || hasWholeTerm(p.description, t)
        )
    );
    if (matchedProducts.length > 0) {
      score += 18;
      matchReasons.push(`Offers ${matchedProducts[0].name}`);
    }

    // 4. Category Intent Match
    const categoryHit =
      intent.matchedCategoryIds.length > 0 &&
      company.categoryIds.some((id) => intent.matchedCategoryIds.includes(id));
    if (categoryHit) {
      score += 16;
      const catNames = company.categories
        .filter((c) => intent.matchedCategoryIds.includes(c.id))
        .map((c) => c.name);
      if (catNames[0]) matchReasons.push(`Category: ${catNames[0]}`);
    }

    const hasDomainMatch = score > 0 || domainTokens.length === 0;

    // 5. Coimbatore Area Intent Match (only boost if domain matches or query was area-only)
    if (intent.extractedArea && hasDomainMatch) {
      const areaLow = intent.extractedArea.toLowerCase();
      const areaHit = company.branches.some(
        (b) =>
          b.city.toLowerCase().includes(areaLow) ||
          b.area.toLowerCase().includes(areaLow)
      );
      if (areaHit) {
        score += 15;
        matchReasons.push(`Area: ${intent.extractedArea}`);
      } else {
        score -= 8;
      }
    }

    // 6. Certification Intent Match
    if (
      hasDomainMatch &&
      intent.wantsCertified &&
      (company.isVerified || company.certifications.length > 0)
    ) {
      score += 12;
      if (company.certifications[0]) {
        matchReasons.push(company.certifications[0].name);
      } else if (company.isVerified) {
        matchReasons.push('Verified');
      }
    }

    return {
      matched: score > 0 && hasDomainMatch,
      score: hasDomainMatch ? score : 0,
      keywordTier: bestKeywordTier,
      keywordTierWeight,
      matchReasons: matchReasons.slice(0, 3)
    };
  }
};
