export const eventCategories = ['COMPETITION','CONCERT','ACADEMIC','SPORTS','VOLUNTEER','WORKSHOP','COMMUNITY','RECRUITMENT'] as const;
export type EventCategory = typeof eventCategories[number];
export const eventCategoryLabels: Record<EventCategory, string> = {
  COMPETITION: 'Competition', CONCERT: 'Concert', ACADEMIC: 'Academic', SPORTS: 'Sports',
  VOLUNTEER: 'Volunteering', WORKSHOP: 'Workshop', COMMUNITY: 'Community', RECRUITMENT: 'Recruitment',
};
