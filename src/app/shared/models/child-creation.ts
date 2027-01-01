export interface CreateContact {
  firstName: string;
  lastName: string;
  phone?: string | null;
  relationshipTypeId: number;
  middleName?: string | null;
  secondLastName?: string | null;
}

export interface CreateContactForChild extends CreateContact {
  childId: string;
}

export interface CreateChildWithContact {
  childFirstName: string;
  childLastName: string;
  childBirthDate: string;
  childMiddleName?: string | null;
  childSecondLastName?: string | null;
  contacts: CreateContact[];
}

export interface CreateChildWithContactResponse {
  child_id: string;
  contact_ids: string[];
}

export interface CreateContactResponse {
  contact_id: string;
}
