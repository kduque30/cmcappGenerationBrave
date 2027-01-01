export interface ChildSearchContact {
  id: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  secondLastName: string | null;
  phone: string | null;
  relationship: {
    id: number;
    name: string;
  };
}

export interface ChildSearchItem {
  id: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  secondLastName: string | null;
  age: number;
  inClass: boolean;
  deliveryContactId: string | null;
  contacts: ChildSearchContact[];
}

export interface ChildSearchResult {
  data: ChildSearchItem[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export type ChildSearchResponse = ChildSearchResult | ChildSearchItem;
