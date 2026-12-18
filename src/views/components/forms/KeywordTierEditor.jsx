import React, { useState } from 'react';
import { Plus, Sparkles, Tag, X } from 'lucide-react';
import { KEYWORD_LIMITS } from '../../../utils/constants';

const TIERS = [
  {
    key: 'primary',
    label: 'Primary Keywords',
    hint: 'Top priority terms (3x search weight)',
    limit: KEYWORD_LIMITS.primary,
    badgeBg: '#E6F4EA',
    badgeColor: '#15803D',
    badgeBorder: 'rgba(21, 128, 61, 0.35)'
  },
  {
    key: 'secondary',
    label: 'Secondary Keywords',
    hint: 'Core products & services (2x weight)',
    limit: KEYWORD_LIMITS.secondary,
    badgeBg: '#EAF3FA',
    badgeColor: '#0F4C81',
    badgeBorder: 'rgba(15, 76, 129, 0.28)'
  },
  {
    key: 'third',
    label: 'Third Keywords',
    hint: 'Coimbatore area & long-tail terms (1x weight)',
    limit: KEYWORD_LIMITS.third,
    badgeBg: '#F1F5F9',
    badgeColor: '#475569',
    badgeBorder: '#CBD5E1'
  }
];

export function KeywordTierEditor({
  keywords = { primary: [], secondary: [], third: [] },
  onChange,
  onSuggestKeywords
}) {
  const [inputs, setInputs] = useState({ primary: '', secondary: '', third: '' });

  const safeKeywords = {
    primary: Array.isArray(keywords?.primary) ? keywords.primary : [],
    secondary: Array.isArray(keywords?.secondary) ? keywords.secondary : [],
    third: Array.isArray(keywords?.third) ? keywords.third : []
  };

  const handleAdd = (tierKey, limit) => {
    const raw = (inputs[tierKey] || '').trim();
    if (!raw) return;
    const current = safeKeywords[tierKey];
    if (current.length >= limit) return;
    if (current.some((k) => k.toLowerCase() === raw.toLowerCase())) {
      setInputs((prev) => ({ ...prev, [tierKey]: '' }));
      return;
    }

    onChange?.({
      ...safeKeywords,
      [tierKey]: [...current, raw]
    });
    setInputs((prev) => ({ ...prev, [tierKey]: '' }));
  };

  const handleRemove = (tierKey, itemToRemove) => {
    onChange?.({
      ...safeKeywords,
      [tierKey]: safeKeywords[tierKey].filter((item) => item !== itemToRemove)
    });
  };

  return (
    <div
      style={{
        border: '1px solid var(--color-border)',
        borderRadius: 10,
        padding: '1rem',
        backgroundColor: '#FAFBFD',
        marginTop: '0.75rem'
      }}
    >
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <div className="d-flex align-items-center gap-2 fw-600" style={{ fontSize: '0.96rem' }}>
            <Tag size={16} color="var(--color-primary)" />
            Search Keywords (Primary, Secondary &amp; Third)
          </div>
          <div className="text-xs text-muted">
            Used by KovaiGrowth AI Search to match your business profile accurately (optional).
          </div>
        </div>
        {onSuggestKeywords && (
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={onSuggestKeywords}
          >
            <Sparkles size={14} /> AI Suggest Keywords
          </button>
        )}
      </div>

      <div className="d-flex flex-column gap-3">
        {TIERS.map((tier) => {
          const items = safeKeywords[tier.key];
          const atLimit = items.length >= tier.limit;

          return (
            <div
              key={tier.key}
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid var(--color-border)',
                borderRadius: 8,
                padding: '0.75rem'
              }}
            >
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-1 mb-2">
                <div>
                  <span className="fw-600 text-sm">{tier.label}</span>
                  <span className="text-xs text-muted ms-2">{tier.hint}</span>
                </div>
                <span
                  className="badge"
                  style={{
                    backgroundColor: tier.badgeBg,
                    color: tier.badgeColor,
                    border: `1px solid ${tier.badgeBorder}`
                  }}
                >
                  {items.length} / {tier.limit}
                </span>
              </div>

              <div className="d-flex flex-wrap gap-1 mb-2">
                {items.length === 0 ? (
                  <span className="text-xs text-muted">No {tier.key} keywords added yet.</span>
                ) : (
                  items.map((kw) => (
                    <span
                      key={kw}
                      className="d-inline-flex align-items-center gap-1"
                      style={{
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        padding: '0.2rem 0.55rem',
                        borderRadius: 999,
                        backgroundColor: tier.badgeBg,
                        color: tier.badgeColor,
                        border: `1px solid ${tier.badgeBorder}`
                      }}
                    >
                      {kw}
                      <button
                        type="button"
                        aria-label={`Remove ${kw}`}
                        onClick={() => handleRemove(tier.key, kw)}
                        style={{
                          background: 'transparent',
                          border: 0,
                          padding: 0,
                          display: 'inline-flex',
                          color: 'inherit',
                          cursor: 'pointer'
                        }}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))
                )}
              </div>

              <div className="d-flex gap-2">
                <input
                  type="text"
                  className="form-control"
                  style={{ fontSize: '0.84rem', padding: '0.35rem 0.65rem' }}
                  placeholder={
                    atLimit
                      ? `Limit of ${tier.limit} reached`
                      : `Add ${tier.key} keyword and press Enter...`
                  }
                  disabled={atLimit}
                  value={inputs[tier.key]}
                  onChange={(e) =>
                    setInputs((prev) => ({ ...prev, [tier.key]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAdd(tier.key, tier.limit);
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={atLimit || !inputs[tier.key].trim()}
                  onClick={() => handleAdd(tier.key, tier.limit)}
                >
                  <Plus size={14} /> Add
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
