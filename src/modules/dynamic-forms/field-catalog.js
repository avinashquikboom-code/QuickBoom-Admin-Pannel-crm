export const FIELD_COMPONENT_GROUPS = [
  {
    group: 'Basic Fields',
    items: [
      { fieldType: 'short_text', label: 'Short Text', defaultPlaceholder: 'Enter text...' },
      { fieldType: 'long_text', label: 'Long Text / Textarea', defaultPlaceholder: 'Enter details...' },
      { fieldType: 'email', label: 'Email', defaultPlaceholder: 'name@example.com' },
      { fieldType: 'phone', label: 'Phone Number', defaultPlaceholder: '+91 9876543210' },
      { fieldType: 'number', label: 'Number', defaultPlaceholder: '0' },
      { fieldType: 'date', label: 'Date' },
      { fieldType: 'time', label: 'Time' },
      { fieldType: 'dob', label: 'Date of Birth' },
      { fieldType: 'age', label: 'Age', defaultPlaceholder: 'e.g. 8' },
      { fieldType: 'url', label: 'URL', defaultPlaceholder: 'https://...' },
      { fieldType: 'address', label: 'Address', defaultPlaceholder: 'Street, Landmark' },
      { fieldType: 'city', label: 'City', defaultPlaceholder: 'City' },
      { fieldType: 'state', label: 'State', defaultPlaceholder: 'State' },
      { fieldType: 'country', label: 'Country', defaultPlaceholder: 'India' },
      { fieldType: 'pincode', label: 'Pincode', defaultPlaceholder: '400001' },
    ],
  },
  {
    group: 'Selection Fields',
    items: [
      { fieldType: 'single_select', label: 'Single Select', optionsJson: ['Option 1', 'Option 2'] },
      { fieldType: 'multi_select', label: 'Multi Select', optionsJson: ['Option 1', 'Option 2', 'Option 3'] },
      { fieldType: 'dropdown', label: 'Dropdown', optionsJson: ['Option 1', 'Option 2'] },
      { fieldType: 'radio', label: 'Radio Buttons', optionsJson: ['Choice A', 'Choice B'] },
      { fieldType: 'checkbox', label: 'Checkboxes', optionsJson: ['Item 1', 'Item 2'] },
      { fieldType: 'yes_no', label: 'Yes / No', optionsJson: ['Yes', 'No'] },
      { fieldType: 'rating', label: 'Rating (1–5)' },
      { fieldType: 'linear_scale', label: 'Linear Scale (1–10)' },
    ],
  },
  {
    group: 'Advanced Fields',
    items: [
      { fieldType: 'file_upload', label: 'File Upload' },
      { fieldType: 'image_upload', label: 'Image Upload' },
      { fieldType: 'video_upload', label: 'Video Upload' },
      { fieldType: 'audio_upload', label: 'Audio Upload' },
      { fieldType: 'signature', label: 'Signature' },
      { fieldType: 'consent_checkbox', label: 'Consent Checkbox' },
      { fieldType: 'terms', label: 'Terms & Conditions' },
      { fieldType: 'section_heading', label: 'Section Heading' },
      { fieldType: 'description', label: 'Description / Instructions' },
      { fieldType: 'divider', label: 'Divider' },
      { fieldType: 'hidden', label: 'Hidden Field' },
      { fieldType: 'repeater', label: 'Repeater / Add Entry' },
    ],
  },
];

export const CONDITION_OPERATORS = [
  { value: 'equals', label: 'Equals' },
  { value: 'not_equals', label: 'Not Equals' },
  { value: 'contains', label: 'Contains' },
  { value: 'is_empty', label: 'Is Empty' },
  { value: 'is_not_empty', label: 'Is Not Empty' },
  { value: 'gt', label: 'Greater Than' },
  { value: 'lt', label: 'Less Than' },
];

export function evaluateClientCondition(group, answers = {}) {
  if (!group || !Array.isArray(group.rules) || group.rules.length === 0) return true;
  const checkRule = (rule) => {
    if (!rule?.fieldKey) return true;
    const actual = answers?.[rule.fieldKey];
    const expected = rule.value;
    const isEmpty =
      actual === null ||
      actual === undefined ||
      (typeof actual === 'string' && actual.trim() === '') ||
      (Array.isArray(actual) && actual.length === 0);

    switch (rule.operator) {
      case 'is_empty':
        return isEmpty;
      case 'is_not_empty':
        return !isEmpty;
      case 'equals':
        if (Array.isArray(actual)) return actual.map(String).includes(String(expected));
        return String(actual ?? '').trim().toLowerCase() === String(expected ?? '').trim().toLowerCase();
      case 'not_equals':
        if (Array.isArray(actual)) return !actual.map(String).includes(String(expected));
        return String(actual ?? '').trim().toLowerCase() !== String(expected ?? '').trim().toLowerCase();
      case 'contains':
        if (Array.isArray(actual)) {
          return actual.some((item) => String(item).toLowerCase().includes(String(expected ?? '').toLowerCase()));
        }
        return String(actual ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
      case 'gt':
        return Number(actual) > Number(expected);
      case 'lt':
        return Number(actual) < Number(expected);
      default:
        return true;
    }
  };

  return (group.logic || 'AND').toUpperCase() === 'OR'
    ? group.rules.some(checkRule)
    : group.rules.every(checkRule);
}
