# Shopify Product Carousel

This Shopify theme includes a configurable product carousel that can be added to Online Store 2.0 templates and pages through the theme editor.

## Custom product section

### Approach

- `sections/custom-product-carousel.liquid` defines the section, its theme-editor settings, responsive slider controls, mobile pagination dots, and the add-to-cart dialog.
- `snippets/custom-product-carousel-card.liquid` renders each product card. Available single-variant products can be added to the cart directly; products with multiple variants link to their product page so shoppers can choose an option.
- `assets/custom-product-carousel.css` styles the carousel and dialog, keeps product media dimensions stable while images load, and adapts the layout for mobile.
- `assets/custom-product-carousel.js` handles slider pagination, Shopify's AJAX cart request, cart count/total refresh, and the confirmation dialog.

Merchants can choose a collection, heading, product limit, desktop columns, color scheme, and section spacing. The carousel uses Shopify-rendered product data and cart routes rather than hard-coded product or store details.

### Assumptions

- The theme is an Online Store 2.0 theme, and the selected template or page supports sections.
- A collection is selected in the theme editor. If no collection is selected, the section shows placeholder cards in the editor.
- A product with more than one variant requires a selection, so its call to action opens the product page instead of adding a default variant.
- Add-to-cart and cart-summary behavior requires a working Shopify storefront session. The cart count bubble is refreshed when the theme provides its standard `cart-icon-bubble` element.

### Testing

Run Theme Check from the theme root:

```bash
shopify theme check
```

Start a development preview using the store/theme configured for your environment, or supply your own:

```bash
shopify theme dev --store your-store.myshopify.com --theme THEME_ID
```

In the Shopify theme editor, add the **Custom product carousel** section to a page or template, select a collection containing available single-variant, multi-variant, and sold-out products, then verify:

1. The first product starts at the left edge of the carousel without a large blank gap, and cards keep their layout while images load.
2. The heading and collection can be changed in the editor; product count and desktop columns follow their settings.
3. Desktop and mobile layouts work; arrows navigate slides, and pagination dots appear only on mobile.
4. A single-variant product can be added to the cart. The confirmation dialog shows the product, updated cart count, and total; **Continue Shopping** closes it and **Go To Cart** opens the cart.
5. The header cart bubble updates after adding an item. Multi-variant products open their product page, and unavailable products cannot be added.

