import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createRunningQuote,
  createWhyChooseCard,
  deleteRunningQuote,
  deleteWhyChooseCard,
  fetchAdminWebsiteContent,
  toggleAdminWebsitePublish,
  updateAdminWebsiteContent,
  updateRunningQuote,
  updateWhyChooseCard,
  type WebsiteContentData,
  type WebsiteRunningQuote,
  type WebsiteWhyChooseCard
} from '../api/adminModules';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  PageHeader,
  Tabs
} from '../components/ui';

type ContentSectionTab = 'hero' | 'whyChoose' | 'quotes' | 'about' | 'contact' | 'visibility';

function isPreviewableImageUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/assets/') && !trimmed.includes('..')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function WebsiteManagementPage() {
  const { accessToken, hasPermission } = useAdminAuth();
  const canEdit = hasPermission('website_management:edit');
  const canPublish = hasPermission('website_management:publish');

  const [activeTab, setActiveTab] = useState<ContentSectionTab>('hero');
  const [data, setData] = useState<WebsiteContentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [itemBusy, setItemBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [confirmUnpublishOpen, setConfirmUnpublishOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Main form state
  const [heroTitle, setHeroTitle] = useState('');
  const [heroSubtitle, setHeroSubtitle] = useState('');
  const [heroDescription, setHeroDescription] = useState('');
  const [heroImageUrl, setHeroImageUrl] = useState('');
  const [tagline, setTagline] = useState('');
  const [whyChooseHeading, setWhyChooseHeading] = useState('');
  const [whyChooseDescription, setWhyChooseDescription] = useState('');
  const [whyChooseCards, setWhyChooseCards] = useState<WebsiteWhyChooseCard[]>([]);
  const [runningQuotes, setRunningQuotes] = useState<WebsiteRunningQuote[]>([]);
  const [introHeading, setIntroHeading] = useState('');
  const [introContent, setIntroContent] = useState('');
  const [aboutHeading, setAboutHeading] = useState('');
  const [aboutContent, setAboutContent] = useState('');
  const [footerSummary, setFooterSummary] = useState('');
  const [footerCopyright, setFooterCopyright] = useState('');
  const [publicPhone, setPublicPhone] = useState('');
  const [publicEmail, setPublicEmail] = useState('');
  const [publicLocation, setPublicLocation] = useState('');
  const [socialLinks, setSocialLinks] = useState({
    instagram: '',
    youtube: '',
    facebook: '',
    whatsapp: ''
  });
  const [visibility, setVisibility] = useState({
    showHeroSection: true,
    showWhyChooseSection: true,
    showRunningQuotes: true,
    showIntroSection: true,
    showAboutSection: true,
    showFooterContact: true,
    showSocialLinks: true
  });

  // Why Choose Us card editor state
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [cardTitle, setCardTitle] = useState('');
  const [cardDescription, setCardDescription] = useState('');
  const [cardOrder, setCardOrder] = useState(1);
  const [cardVisible, setCardVisible] = useState(true);

  // Running Quotes editor state
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [quoteText, setQuoteText] = useState('');
  const [quoteAttribution, setQuoteAttribution] = useState('');
  const [quoteOrder, setQuoteOrder] = useState(1);
  const [quoteActive, setQuoteActive] = useState(true);

  const hydrateForm = (item: WebsiteContentData) => {
    setHeroTitle(item.heroTitle);
    setHeroSubtitle(item.heroSubtitle ?? '');
    setHeroDescription(item.heroDescription);
    setHeroImageUrl(item.heroImageUrl ?? '');
    setTagline(item.tagline);
    setWhyChooseHeading(item.whyChooseHeading);
    setWhyChooseDescription(item.whyChooseDescription ?? '');
    setWhyChooseCards(item.whyChooseCards ?? []);
    setRunningQuotes(item.runningQuotes ?? []);
    setCardOrder((item.whyChooseCards?.length ?? 0) + 1);
    setQuoteOrder((item.runningQuotes?.length ?? 0) + 1);
    setIntroHeading(item.introHeading);
    setIntroContent(item.introContent);
    setAboutHeading(item.aboutHeading);
    setAboutContent(item.aboutContent);
    setFooterSummary(item.footerSummary);
    setFooterCopyright(item.footerCopyright);
    setPublicPhone(item.publicPhone);
    setPublicEmail(item.publicEmail);
    setPublicLocation(item.publicLocation);
    setSocialLinks({
      instagram: item.socialLinks?.instagram ?? '',
      youtube: item.socialLinks?.youtube ?? '',
      facebook: item.socialLinks?.facebook ?? '',
      whatsapp: item.socialLinks?.whatsapp ?? ''
    });
    setVisibility({
      showHeroSection: item.visibility?.showHeroSection ?? true,
      showWhyChooseSection: item.visibility?.showWhyChooseSection ?? true,
      showRunningQuotes: item.visibility?.showRunningQuotes ?? true,
      showIntroSection: item.visibility?.showIntroSection ?? true,
      showAboutSection: item.visibility?.showAboutSection ?? true,
      showFooterContact: item.visibility?.showFooterContact ?? true,
      showSocialLinks: item.visibility?.showSocialLinks ?? true
    });
  };

  const loadContent = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAdminWebsiteContent(accessToken, signal);
        setData(res);
        hydrateForm(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load website content');
      } finally {
        setLoading(false);
      }
    },
    [accessToken]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadContent(controller.signal);
    return () => controller.abort();
  }, [loadContent]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !canEdit) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await updateAdminWebsiteContent(accessToken, {
        heroTitle: heroTitle.trim(),
        heroSubtitle: heroSubtitle.trim(),
        heroDescription: heroDescription.trim(),
        heroImageUrl: heroImageUrl.trim(),
        tagline: tagline.trim(),
        whyChooseHeading: whyChooseHeading.trim(),
        whyChooseDescription: whyChooseDescription.trim(),
        introHeading: introHeading.trim(),
        introContent: introContent.trim(),
        aboutHeading: aboutHeading.trim(),
        aboutContent: aboutContent.trim(),
        footerSummary: footerSummary.trim(),
        footerCopyright: footerCopyright.trim(),
        publicPhone: publicPhone.trim(),
        publicEmail: publicEmail.trim(),
        publicLocation: publicLocation.trim(),
        socialLinks,
        visibility
      });
      setData(updated);
      hydrateForm(updated);
      setFeedback({
        type: 'success',
        text: 'Website content saved. Published changes appear on the public website on refresh without redeployment.'
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save website content'
      });
    } finally {
      setSaving(false);
    }
  };

  const resetCardForm = (nextOrder: number) => {
    setEditingCardId(null);
    setCardTitle('');
    setCardDescription('');
    setCardOrder(nextOrder);
    setCardVisible(true);
  };

  const handleSaveCard = async () => {
    if (!accessToken || !canEdit) return;
    if (cardTitle.trim().length < 2 || cardDescription.trim().length < 5) {
      setFeedback({
        type: 'error',
        text: 'Card title (min 2 chars) and description (min 5 chars) are required.'
      });
      return;
    }
    setItemBusy(true);
    setFeedback(null);
    try {
      const payload = {
        title: cardTitle.trim(),
        description: cardDescription.trim(),
        displayOrder: Math.max(1, Number(cardOrder) || 1),
        isVisible: cardVisible
      };
      const updated = editingCardId
        ? await updateWhyChooseCard(accessToken, editingCardId, payload)
        : await createWhyChooseCard(accessToken, payload);
      setData(updated);
      hydrateForm(updated);
      resetCardForm((updated.whyChooseCards?.length ?? 0) + 1);
      setFeedback({
        type: 'success',
        text: editingCardId ? 'Why Choose Us card updated.' : 'Why Choose Us card added.'
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save Why Choose Us card'
      });
    } finally {
      setItemBusy(false);
    }
  };

  const handleToggleCardVisibility = async (card: WebsiteWhyChooseCard) => {
    if (!accessToken || !canEdit) return;
    setItemBusy(true);
    setFeedback(null);
    try {
      const updated = await updateWhyChooseCard(accessToken, card.id, {
        isVisible: !card.isVisible
      });
      setData(updated);
      hydrateForm(updated);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update card visibility'
      });
    } finally {
      setItemBusy(false);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    if (!accessToken || !canEdit) return;
    setItemBusy(true);
    setFeedback(null);
    try {
      const updated = await deleteWhyChooseCard(accessToken, cardId);
      setData(updated);
      hydrateForm(updated);
      if (editingCardId === cardId) {
        resetCardForm((updated.whyChooseCards?.length ?? 0) + 1);
      }
      setFeedback({ type: 'success', text: 'Why Choose Us card deleted.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete card'
      });
    } finally {
      setItemBusy(false);
    }
  };

  const resetQuoteForm = (nextOrder: number) => {
    setEditingQuoteId(null);
    setQuoteText('');
    setQuoteAttribution('');
    setQuoteOrder(nextOrder);
    setQuoteActive(true);
  };

  const handleSaveQuote = async () => {
    if (!accessToken || !canEdit) return;
    if (quoteText.trim().length < 3) {
      setFeedback({ type: 'error', text: 'Quote text must be at least 3 characters.' });
      return;
    }
    setItemBusy(true);
    setFeedback(null);
    try {
      const payload = {
        quoteText: quoteText.trim(),
        attribution: quoteAttribution.trim(),
        displayOrder: Math.max(1, Number(quoteOrder) || 1),
        isActive: quoteActive
      };
      const updated = editingQuoteId
        ? await updateRunningQuote(accessToken, editingQuoteId, payload)
        : await createRunningQuote(accessToken, payload);
      setData(updated);
      hydrateForm(updated);
      resetQuoteForm((updated.runningQuotes?.length ?? 0) + 1);
      setFeedback({
        type: 'success',
        text: editingQuoteId ? 'Running quote updated.' : 'Running quote added.'
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save running quote'
      });
    } finally {
      setItemBusy(false);
    }
  };

  const handleToggleQuoteActive = async (quote: WebsiteRunningQuote) => {
    if (!accessToken || !canEdit) return;
    setItemBusy(true);
    setFeedback(null);
    try {
      const updated = await updateRunningQuote(accessToken, quote.id, {
        isActive: !quote.isActive
      });
      setData(updated);
      hydrateForm(updated);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update quote status'
      });
    } finally {
      setItemBusy(false);
    }
  };

  const handleDeleteQuote = async (quoteId: string) => {
    if (!accessToken || !canEdit) return;
    setItemBusy(true);
    setFeedback(null);
    try {
      const updated = await deleteRunningQuote(accessToken, quoteId);
      setData(updated);
      hydrateForm(updated);
      if (editingQuoteId === quoteId) {
        resetQuoteForm((updated.runningQuotes?.length ?? 0) + 1);
      }
      setFeedback({ type: 'success', text: 'Running quote deleted.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete quote'
      });
    } finally {
      setItemBusy(false);
    }
  };

  const performPublishToggle = async (nextPublished: boolean) => {
    if (!accessToken || !canPublish) return;
    setPublishing(true);
    setFeedback(null);
    try {
      const updated = await toggleAdminWebsitePublish(accessToken, nextPublished);
      setData(updated);
      setConfirmUnpublishOpen(false);
      setFeedback({
        type: 'success',
        text: nextPublished
          ? 'Website content API feed is now Published and live on the public homepage.'
          : 'Website content API feed is now Unpublished (public homepage will show safe static fallback).'
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to change publish state'
      });
    } finally {
      setPublishing(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="page-stack">
        <PageHeader title="Website Management" />
        <LoadingState label="Loading website content configuration..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="page-stack">
        <PageHeader title="Website Management" />
        <ErrorState
          title="Could not load website management"
          message={error ?? 'No content found'}
          onRetry={() => void loadContent()}
        />
      </div>
    );
  }

  return (
    <div className="page-stack">
      <PageHeader
        title="Website Management"
        description="Manage Hero section, Why Choose Us cards, Running Quotes, contact details, and public visibility dynamically without frontend redeployment."
        meta={
          <Badge tone={data.isPublished ? 'success' : 'neutral'} dot>
            API Feed: {data.isPublished ? 'Published' : 'Unpublished'}
          </Badge>
        }
        actions={
          <>
            {canPublish && (
              <Button
                variant="secondary"
                loading={publishing}
                onClick={() => {
                  if (data.isPublished) setConfirmUnpublishOpen(true);
                  else void performPublishToggle(true);
                }}
              >
                {data.isPublished ? 'Unpublish API feed' : 'Publish API feed'}
              </Button>
            )}
            {canEdit && (
              <Button type="submit" form="website-content-form" variant="primary" loading={saving}>
                {saving ? 'Saving...' : 'Save changes'}
              </Button>
            )}
          </>
        }
      />

      <Alert tone="info" title={`Public Website Sync (${data.publicSync.staticHtmlBindingStatus})`}>
        {data.publicSync.notice}
      </Alert>

      {feedback && (
        <Alert tone={feedback.type} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      <div>
        <Tabs<ContentSectionTab>
          ariaLabel="Website content sections"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: 'hero', label: 'Hero Section' },
            { value: 'whyChoose', label: `Why Choose Us (${whyChooseCards.length})` },
            { value: 'quotes', label: `Running Quotes (${runningQuotes.length})` },
            { value: 'about', label: 'Intro & About' },
            { value: 'contact', label: 'Footer & Contact' },
            { value: 'visibility', label: 'Visibility' }
          ]}
        />
      </div>

      <form id="website-content-form" onSubmit={(e) => void handleSave(e)} className="page-stack">
        {activeTab === 'hero' && (
          <Card>
            <CardHeader
              title="Hero Section"
              description="Manage the tagline, main heading, subtitle, description, hero image, and visibility."
            />
            <div className="ui-form-stack">
              <label className="ui-checkbox-label">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={visibility.showHeroSection}
                  onChange={(e) =>
                    setVisibility((prev) => ({ ...prev, showHeroSection: e.target.checked }))
                  }
                />
                <span>Show Hero Section on public homepage</span>
              </label>

              <div className="ui-form-grid-2">
                <Field label="Tagline" htmlFor="web-tagline" required>
                  <input
                    id="web-tagline"
                    type="text"
                    className="ui-input"
                    required
                    disabled={!canEdit}
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                  />
                </Field>
                <Field label="Subtitle" htmlFor="web-hero-subtitle">
                  <input
                    id="web-hero-subtitle"
                    type="text"
                    className="ui-input"
                    disabled={!canEdit}
                    value={heroSubtitle}
                    onChange={(e) => setHeroSubtitle(e.target.value)}
                    placeholder="Wisdom · Wellness · Devotion"
                  />
                </Field>
              </div>

              <Field label="Main heading" htmlFor="web-hero-title" required>
                <input
                  id="web-hero-title"
                  type="text"
                  className="ui-input"
                  required
                  disabled={!canEdit}
                  value={heroTitle}
                  onChange={(e) => setHeroTitle(e.target.value)}
                />
              </Field>

              <Field label="Description" htmlFor="web-hero-desc" required>
                <textarea
                  id="web-hero-desc"
                  className="ui-textarea"
                  rows={3}
                  required
                  disabled={!canEdit}
                  value={heroDescription}
                  onChange={(e) => setHeroDescription(e.target.value)}
                />
              </Field>

              <Field
                label="Hero image URL"
                htmlFor="web-hero-img"
                helperText="Only approved /assets/... relative paths or public https:// image URLs are allowed."
              >
                <input
                  id="web-hero-img"
                  type="text"
                  className="ui-input"
                  disabled={!canEdit}
                  value={heroImageUrl}
                  onChange={(e) => setHeroImageUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/... or /assets/sri-yantra-gold.svg"
                />
              </Field>

              {isPreviewableImageUrl(heroImageUrl) && (
                <div>
                  <img
                    src={heroImageUrl.trim()}
                    alt="Hero preview"
                    style={{
                      maxHeight: '140px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-subtle)',
                      objectFit: 'cover'
                    }}
                  />
                </div>
              )}
            </div>
          </Card>
        )}

        {activeTab === 'whyChoose' && (
          <div className="page-stack">
            <Card>
              <CardHeader
                title="Why Choose Us — Section Header"
                description="Edit the section heading, description, and visibility (click Save changes to apply header updates)."
              />
              <div className="ui-form-stack">
                <label className="ui-checkbox-label">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={visibility.showWhyChooseSection}
                    onChange={(e) =>
                      setVisibility((prev) => ({
                        ...prev,
                        showWhyChooseSection: e.target.checked
                      }))
                    }
                  />
                  <span>Show Why Choose Us section on public homepage</span>
                </label>

                <Field label="Section heading" htmlFor="web-why-head" required>
                  <input
                    id="web-why-head"
                    type="text"
                    className="ui-input"
                    required
                    disabled={!canEdit}
                    value={whyChooseHeading}
                    onChange={(e) => setWhyChooseHeading(e.target.value)}
                  />
                </Field>

                <Field label="Section description" htmlFor="web-why-desc">
                  <textarea
                    id="web-why-desc"
                    className="ui-textarea"
                    rows={2}
                    disabled={!canEdit}
                    value={whyChooseDescription}
                    onChange={(e) => setWhyChooseDescription(e.target.value)}
                  />
                </Field>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Why Choose Us — Content Cards"
                description="Add, edit, reorder, hide, or delete individual cards. Hidden cards are excluded from the public API."
              />

              {canEdit && (
                <div className="ui-subpanel ui-form-stack" style={{ marginBottom: '1rem' }}>
                  <h3 className="ui-subpanel-title">
                    {editingCardId ? 'Edit Card' : 'Add New Card'}
                  </h3>
                  <div className="ui-form-grid-3">
                    <Field label="Card title" htmlFor="why-card-title" required>
                      <input
                        id="why-card-title"
                        type="text"
                        className="ui-input"
                        value={cardTitle}
                        onChange={(e) => setCardTitle(e.target.value)}
                        placeholder="e.g. Verified Experts"
                      />
                    </Field>
                    <Field label="Display order" htmlFor="why-card-order" required>
                      <input
                        id="why-card-order"
                        type="number"
                        min={1}
                        max={100}
                        className="ui-input"
                        value={cardOrder}
                        onChange={(e) => setCardOrder(Number(e.target.value))}
                      />
                    </Field>
                    <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '0.4rem' }}>
                      <label className="ui-checkbox-label">
                        <input
                          type="checkbox"
                          checked={cardVisible}
                          onChange={(e) => setCardVisible(e.target.checked)}
                        />
                        <span>Visible publicly</span>
                      </label>
                    </div>
                  </div>
                  <Field label="Card description" htmlFor="why-card-desc" required>
                    <textarea
                      id="why-card-desc"
                      className="ui-textarea"
                      rows={2}
                      value={cardDescription}
                      onChange={(e) => setCardDescription(e.target.value)}
                      placeholder="Short value proposition displayed on the card."
                    />
                  </Field>
                  <div className="ui-cell-actions">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      loading={itemBusy}
                      onClick={() => void handleSaveCard()}
                    >
                      {editingCardId ? 'Update card' : 'Add card'}
                    </Button>
                    {editingCardId && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => resetCardForm(whyChooseCards.length + 1)}
                      >
                        Cancel edit
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {whyChooseCards.length === 0 ? (
                <EmptyState
                  title="No Why Choose Us cards"
                  description="Add cards above to populate the Why Choose Us section."
                />
              ) : (
                <div className="ui-table-wrap">
                  <table className="ui-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Title &amp; Description</th>
                        <th>Visibility</th>
                        <th className="col-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {whyChooseCards.map((card) => (
                        <tr key={card.id}>
                          <td className="tabular-nums">{card.displayOrder}</td>
                          <td>
                            <div className="ui-cell-primary">{card.title}</div>
                            <div className="ui-cell-sub">{card.description}</div>
                          </td>
                          <td>
                            <Badge tone={card.isVisible ? 'success' : 'neutral'} dot>
                              {card.isVisible ? 'Visible' : 'Hidden'}
                            </Badge>
                          </td>
                          <td className="col-right">
                            {canEdit ? (
                              <div className="ui-cell-actions">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  disabled={itemBusy}
                                  onClick={() => {
                                    setEditingCardId(card.id);
                                    setCardTitle(card.title);
                                    setCardDescription(card.description);
                                    setCardOrder(card.displayOrder);
                                    setCardVisible(card.isVisible);
                                  }}
                                >
                                  Edit
                                </Button>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  disabled={itemBusy}
                                  onClick={() => void handleToggleCardVisibility(card)}
                                >
                                  {card.isVisible ? 'Hide' : 'Show'}
                                </Button>
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="sm"
                                  disabled={itemBusy}
                                  onClick={() => void handleDeleteCard(card.id)}
                                >
                                  Delete
                                </Button>
                              </div>
                            ) : (
                              <span className="ui-cell-sub">Read-only</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        )}

        {activeTab === 'quotes' && (
          <Card>
            <CardHeader
              title="Running Spiritual Quotes"
              description="Manage marquee quotes, attribution, display order, and active status. Inactive quotes are excluded from the public API."
            />

            <div className="ui-form-stack" style={{ marginBottom: '1rem' }}>
              <label className="ui-checkbox-label">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={visibility.showRunningQuotes}
                  onChange={(e) =>
                    setVisibility((prev) => ({ ...prev, showRunningQuotes: e.target.checked }))
                  }
                />
                <span>Show Running Quotes strip on public homepage (save changes to apply)</span>
              </label>
            </div>

            {canEdit && (
              <div className="ui-subpanel ui-form-stack" style={{ marginBottom: '1rem' }}>
                <h3 className="ui-subpanel-title">
                  {editingQuoteId ? 'Edit Quote' : 'Add Running Quote'}
                </h3>
                <Field label="Quote text" htmlFor="quote-text-input" required>
                  <textarea
                    id="quote-text-input"
                    className="ui-textarea"
                    rows={2}
                    value={quoteText}
                    onChange={(e) => setQuoteText(e.target.value)}
                    placeholder="e.g. Loka Samasta Sukhino Bhavantu — May all beings everywhere be happy and free"
                  />
                </Field>
                <div className="ui-form-grid-3">
                  <Field label="Author or attribution" htmlFor="quote-attr-input">
                    <input
                      id="quote-attr-input"
                      type="text"
                      className="ui-input"
                      value={quoteAttribution}
                      onChange={(e) => setQuoteAttribution(e.target.value)}
                      placeholder="e.g. Bhagavad Gita 2.50"
                    />
                  </Field>
                  <Field label="Display order" htmlFor="quote-order-input" required>
                    <input
                      id="quote-order-input"
                      type="number"
                      min={1}
                      max={100}
                      className="ui-input"
                      value={quoteOrder}
                      onChange={(e) => setQuoteOrder(Number(e.target.value))}
                    />
                  </Field>
                  <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '0.4rem' }}>
                    <label className="ui-checkbox-label">
                      <input
                        type="checkbox"
                        checked={quoteActive}
                        onChange={(e) => setQuoteActive(e.target.checked)}
                      />
                      <span>Active publicly</span>
                    </label>
                  </div>
                </div>
                <div className="ui-cell-actions">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={itemBusy}
                    onClick={() => void handleSaveQuote()}
                  >
                    {editingQuoteId ? 'Update quote' : 'Add quote'}
                  </Button>
                  {editingQuoteId && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => resetQuoteForm(runningQuotes.length + 1)}
                    >
                      Cancel edit
                    </Button>
                  )}
                </div>
              </div>
            )}

            {runningQuotes.length === 0 ? (
              <EmptyState
                title="No running quotes configured"
                description="Add quotes above to display in the homepage spiritual quotes strip."
              />
            ) : (
              <div className="ui-table-wrap">
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Quote &amp; Attribution</th>
                      <th>Status</th>
                      <th className="col-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runningQuotes.map((quote) => (
                      <tr key={quote.id}>
                        <td className="tabular-nums">{quote.displayOrder}</td>
                        <td>
                          <div className="ui-cell-primary">{quote.quoteText}</div>
                          {quote.attribution && (
                            <div className="ui-cell-sub">— {quote.attribution}</div>
                          )}
                        </td>
                        <td>
                          <Badge tone={quote.isActive ? 'success' : 'neutral'} dot>
                            {quote.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td className="col-right">
                          {canEdit ? (
                            <div className="ui-cell-actions">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={itemBusy}
                                onClick={() => {
                                  setEditingQuoteId(quote.id);
                                  setQuoteText(quote.quoteText);
                                  setQuoteAttribution(quote.attribution);
                                  setQuoteOrder(quote.displayOrder);
                                  setQuoteActive(quote.isActive);
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={itemBusy}
                                onClick={() => void handleToggleQuoteActive(quote)}
                              >
                                {quote.isActive ? 'Deactivate' : 'Activate'}
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={itemBusy}
                                onClick={() => void handleDeleteQuote(quote.id)}
                              >
                                Delete
                              </Button>
                            </div>
                          ) : (
                            <span className="ui-cell-sub">Read-only</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}

        {activeTab === 'about' && (
          <Card>
            <CardHeader
              title="Introductory & About Content"
              description="Public introduction and About Divine Bharat narrative copy."
            />
            <div className="ui-form-stack">
              <Field label="Public introductory heading" htmlFor="web-intro-head" required>
                <input
                  id="web-intro-head"
                  type="text"
                  className="ui-input"
                  required
                  disabled={!canEdit}
                  value={introHeading}
                  onChange={(e) => setIntroHeading(e.target.value)}
                />
              </Field>
              <Field label="Public introductory content" htmlFor="web-intro-body" required>
                <textarea
                  id="web-intro-body"
                  className="ui-textarea"
                  rows={3}
                  required
                  disabled={!canEdit}
                  value={introContent}
                  onChange={(e) => setIntroContent(e.target.value)}
                />
              </Field>
              <Field label="About Divine Bharat heading" htmlFor="web-about-head" required>
                <input
                  id="web-about-head"
                  type="text"
                  className="ui-input"
                  required
                  disabled={!canEdit}
                  value={aboutHeading}
                  onChange={(e) => setAboutHeading(e.target.value)}
                />
              </Field>
              <Field label="About Divine Bharat content" htmlFor="web-about-body" required>
                <textarea
                  id="web-about-body"
                  className="ui-textarea"
                  rows={4}
                  required
                  disabled={!canEdit}
                  value={aboutContent}
                  onChange={(e) => setAboutContent(e.target.value)}
                />
              </Field>
            </div>
          </Card>
        )}

        {activeTab === 'contact' && (
          <Card>
            <CardHeader
              title="Footer, Contact & Social Links"
              description="Public helpline, email, location label, footer summary, and social profiles."
            />
            <div className="ui-form-stack">
              <Field label="Footer summary" htmlFor="web-footer-sum" required>
                <textarea
                  id="web-footer-sum"
                  className="ui-textarea"
                  rows={2}
                  required
                  disabled={!canEdit}
                  value={footerSummary}
                  onChange={(e) => setFooterSummary(e.target.value)}
                />
              </Field>
              <Field label="Footer copyright line" htmlFor="web-footer-copy" required>
                <input
                  id="web-footer-copy"
                  type="text"
                  className="ui-input"
                  required
                  disabled={!canEdit}
                  value={footerCopyright}
                  onChange={(e) => setFooterCopyright(e.target.value)}
                />
              </Field>
              <div className="ui-form-grid-3">
                <Field label="Public phone" htmlFor="web-phone" required>
                  <input
                    id="web-phone"
                    type="text"
                    className="ui-input"
                    required
                    disabled={!canEdit}
                    value={publicPhone}
                    onChange={(e) => setPublicPhone(e.target.value)}
                  />
                </Field>
                <Field label="Public email" htmlFor="web-email" required>
                  <input
                    id="web-email"
                    type="email"
                    className="ui-input"
                    required
                    disabled={!canEdit}
                    value={publicEmail}
                    onChange={(e) => setPublicEmail(e.target.value)}
                  />
                </Field>
                <Field label="Public location" htmlFor="web-loc" required>
                  <input
                    id="web-loc"
                    type="text"
                    className="ui-input"
                    required
                    disabled={!canEdit}
                    value={publicLocation}
                    onChange={(e) => setPublicLocation(e.target.value)}
                  />
                </Field>
              </div>
              <hr className="divider-line" />
              <div className="ui-form-grid-2">
                <Field label="Instagram URL" htmlFor="web-ig">
                  <input
                    id="web-ig"
                    type="url"
                    className="ui-input"
                    disabled={!canEdit}
                    placeholder="https://instagram.com/..."
                    value={socialLinks.instagram}
                    onChange={(e) => setSocialLinks((s) => ({ ...s, instagram: e.target.value }))}
                  />
                </Field>
                <Field label="YouTube URL" htmlFor="web-yt">
                  <input
                    id="web-yt"
                    type="url"
                    className="ui-input"
                    disabled={!canEdit}
                    placeholder="https://youtube.com/..."
                    value={socialLinks.youtube}
                    onChange={(e) => setSocialLinks((s) => ({ ...s, youtube: e.target.value }))}
                  />
                </Field>
                <Field label="Facebook URL" htmlFor="web-fb">
                  <input
                    id="web-fb"
                    type="url"
                    className="ui-input"
                    disabled={!canEdit}
                    placeholder="https://facebook.com/..."
                    value={socialLinks.facebook}
                    onChange={(e) => setSocialLinks((s) => ({ ...s, facebook: e.target.value }))}
                  />
                </Field>
                <Field label="WhatsApp URL" htmlFor="web-wa">
                  <input
                    id="web-wa"
                    type="url"
                    className="ui-input"
                    disabled={!canEdit}
                    placeholder="https://wa.me/..."
                    value={socialLinks.whatsapp}
                    onChange={(e) => setSocialLinks((s) => ({ ...s, whatsapp: e.target.value }))}
                  />
                </Field>
              </div>
            </div>
          </Card>
        )}

        {activeTab === 'visibility' && (
          <Card>
            <CardHeader
              title="Section Visibility"
              description="Control which configurable sections are displayed on the public website."
            />
            <div className="checkbox-card-grid">
              {(
                [
                  ['showHeroSection', 'Hero Section', 'Display primary hero heading, subtitle, description, and artwork'],
                  ['showWhyChooseSection', 'Why Choose Us', 'Display the Why Choose Divine Bharat heading and value cards'],
                  ['showRunningQuotes', 'Running Quotes', 'Display the scrolling spiritual quotes marquee strip'],
                  ['showIntroSection', 'Public Intro Section', 'Display introductory overview block'],
                  ['showAboutSection', 'About Divine Bharat', 'Display About narrative section'],
                  ['showFooterContact', 'Footer Contact Block', 'Display helpline, email, and location'],
                  ['showSocialLinks', 'Social Links', 'Display configured social channel links']
                ] as const
              ).map(([key, label, desc]) => (
                <label
                  key={key}
                  className={`checkbox-card ${visibility[key] ? 'is-selected' : ''}`}
                >
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={visibility[key]}
                    onChange={(e) =>
                      setVisibility((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                  />
                  <span className="checkbox-card-text">
                    <strong>{label}</strong>
                    <small>{desc}</small>
                  </span>
                </label>
              ))}
            </div>
          </Card>
        )}

        <div className="ui-pagination" style={{ borderTop: 'none', paddingTop: 0, marginTop: 0 }}>
          <span className="ui-pagination-meta tabular-nums">
            Last saved {new Date(data.updatedAt).toLocaleString()}
            {data.updatedBy ? ` by ${data.updatedBy.fullName}` : ''}
          </span>
          {canEdit && (
            <Button type="submit" variant="primary" loading={saving}>
              {saving ? 'Saving...' : 'Save website content'}
            </Button>
          )}
        </div>
      </form>

      <ConfirmDialog
        open={confirmUnpublishOpen}
        title="Unpublish website content API?"
        message="Unpublishing causes GET /api/v1/public/website-content to return 404 until republished. The public website will safely display its built-in static fallback content."
        confirmLabel="Unpublish"
        variant="destructive"
        busy={publishing}
        onConfirm={() => void performPublishToggle(false)}
        onCancel={() => setConfirmUnpublishOpen(false)}
      />
    </div>
  );
}
