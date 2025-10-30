export class MenuIngredientsChangedEvent {
  static readonly name = "MenuIngredientsChangedEvent";
  constructor(
    public readonly menuItemId: number,
    public readonly menuItemName: string,
    public readonly changeType:
      | "INGREDIENTS_ADDED"
      | "INGREDIENTS_UPDATED"
      | "INGREDIENTS_REMOVED",
    public readonly affectedIngredientIds: number[],
    public readonly previousIngredientRequirements: {
      ingredientId: number;
      quantity: number;
    }[],
    public readonly newIngredientRequirements: {
      ingredientId: number;
      quantity: number;
    }[],
    public readonly timestamp: Date = new Date()
  ) {}
}
