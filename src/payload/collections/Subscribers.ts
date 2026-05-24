import type { CollectionConfig } from "payload";

export const Subscribers: CollectionConfig = {
  slug: "subscribers",
  admin: {
    useAsTitle: "email",
    group: "Marketing",
    defaultColumns: ["email", "name", "status", "createdAt"],
  },
  access: {
    read: ({ req: { user } }) => !!user,
    create: () => true, // Publicly createable
    update: ({ req: { user } }) => !!user,
    delete: ({ req: { user } }) => !!user,
  },
  fields: [
    {
      name: "email",
      type: "email",
      required: true,
      unique: true,
      admin: {
        description: "Subscriber's email address",
      },
    },
    {
      name: "name",
      type: "text",
      admin: {
        description: "Subscriber's name (optional)",
      },
    },
    {
      name: "status",
      type: "select",
      defaultValue: "active",
      options: [
        { label: "Active", value: "active" },
        { label: "Unsubscribed", value: "unsubscribed" },
      ],
      admin: {
        position: "sidebar",
      },
    },
  ],
  timestamps: true,
};
