export interface ContactInquiryInput {
  name: string;
  contact: string;
  topic: string;
  message: string;
}

export interface ContactValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof ContactInquiryInput, string>>;
}

export function nextSlideIndex(current: number, total: number, step: number): number {
  if (total <= 0) return 0;
  return (((current + step) % total) + total) % total;
}

export function filterByCategory<T extends { category: string }>(
  items: T[],
  category: string,
): T[] {
  if (category === 'all') return items;
  return items.filter((item) => item.category === category);
}

export function computeScrollProgress(scrollY: number, maxScroll: number): number {
  if (maxScroll <= 0) return 0;
  return Math.min(1, Math.max(0, scrollY / maxScroll));
}

export function shouldAutostartIntro(search: string): boolean {
  if (!search) return false;
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  return params.get('autostart') === '1';
}

export function sanitizeSingleLine(value: string, maxLength = 160): string {
  return value.replace(/[\r\n\t\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, maxLength);
}

export function safeExternalUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'tel:') {
      return rawUrl;
    }
    return '#';
  } catch {
    return '#';
  }
}

export function formatEditorialIndex(index: number, total?: number): string {
  const padded = String(Math.max(1, index + 1)).padStart(2, '0');
  if (typeof total === 'number' && total > 0) {
    return `${padded} — ${String(total).padStart(2, '0')}`;
  }
  return padded;
}

export function validateContactInquiry(input: ContactInquiryInput): ContactValidationResult {
  const errors: Partial<Record<keyof ContactInquiryInput, string>> = {};
  const cleanName = typeof input.name === 'string' ? input.name.trim() : '';
  const cleanContact = typeof input.contact === 'string' ? input.contact.trim() : '';
  const cleanMessage = typeof input.message === 'string' ? input.message.trim() : '';

  if (!cleanName || cleanName.length < 2) {
    errors.name = 'Please enter your name (at least 2 characters).';
  } else if (cleanName.length > 120) {
    errors.name = 'Name must be 120 characters or fewer.';
  }

  if (!cleanContact || cleanContact.length < 5) {
    errors.contact = 'Please provide an email address or phone number.';
  } else if (cleanContact.length > 160) {
    errors.contact = 'Contact info must be 160 characters or fewer.';
  }

  if (!cleanMessage || cleanMessage.length < 10) {
    errors.message = 'Please share a brief message (at least 10 characters).';
  } else if (cleanMessage.length > 2000) {
    errors.message = 'Message must be 2000 characters or fewer.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
