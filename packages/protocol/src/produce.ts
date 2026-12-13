export const crops = ["carrot", "pumpkin"] as const;
export const fruit = ["cherry", "peach", "apple", "pear"] as const;
export const produce = [...crops, ...fruit, "egg", "wool"] as const;
export const meals = ["soup", "tart"] as const;
