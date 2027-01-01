/** A relationship option returned by the RelationshipTypes OpenAPI schema. */
export interface RelationshipType {
  id: number;
  name: string;
}

/** Response body for GET /relationship-types. */
export interface RelationshipTypes {
  data: RelationshipType[];
}

/** Response body for the OpenAPI Error schema. */
export interface ApiError {
  error: string;
}
