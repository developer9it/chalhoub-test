if (!customElements.get('custom-product-carousel')) {
  customElements.define(
    'custom-product-carousel',
    class CustomProductCarousel extends HTMLElement {
      constructor() {
        super();

        this.onSubmit = this.onSubmit.bind(this);
        this.onDotClick = this.onDotClick.bind(this);
        this.onSlideChanged = this.onSlideChanged.bind(this);
        this.onDialogClick = this.onDialogClick.bind(this);
        this.onDialogClose = this.onDialogClose.bind(this);
      }

      connectedCallback() {
        this.addEventListener('submit', this.onSubmit);

        this.dialog = this.querySelector('[data-carousel-dialog]');
        this.dialog?.addEventListener('click', this.onDialogClick);
        this.dialog?.addEventListener('close', this.onDialogClose);
        this.querySelectorAll('[data-dialog-close]').forEach((button) => {
          button.addEventListener('click', () => this.closeDialog());
        });

        this.sliderComponent = this.querySelector('slider-component');
        this.sliderComponent?.addEventListener('slideChanged', this.onSlideChanged);

        this.dots = Array.from(this.querySelectorAll('[data-carousel-dot]'));
        this.dots.forEach((dot) => dot.addEventListener('click', this.onDotClick));
      }

      disconnectedCallback() {
        this.removeEventListener('submit', this.onSubmit);
        this.dialog?.removeEventListener('click', this.onDialogClick);
        this.dialog?.removeEventListener('close', this.onDialogClose);
        this.sliderComponent?.removeEventListener('slideChanged', this.onSlideChanged);
        this.dots?.forEach((dot) => dot.removeEventListener('click', this.onDotClick));
      }

      async onSubmit(event) {
        const form = event.target.closest('form[data-carousel-add-form]');
        if (!form || !this.contains(form)) return;

        event.preventDefault();
        const button = form.querySelector('button[type="submit"]');
        if (!button || button.disabled) return;

        this.activeTrigger = button;
        this.setError('');
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');

        try {
          const formData = new FormData(form);
          formData.append('sections', 'cart-icon-bubble');
          formData.append('sections_url', window.location.pathname);

          const requestConfig = fetchConfig('javascript');
          requestConfig.headers['X-Requested-With'] = 'XMLHttpRequest';
          delete requestConfig.headers['Content-Type'];
          requestConfig.body = formData;

          const response = await fetch(window.routes.cart_add_url, requestConfig);
          let addedItem;
          try {
            addedItem = JSON.parse(await response.text());
          } catch {
            throw new Error(
              `Shopify returned an unreadable cart response (${response.status}). Check the storefront session and cart URL.`
            );
          }

          if (!response.ok || addedItem.status) {
            throw new Error(addedItem.description || addedItem.message || this.dataset.cartError);
          }

          this.populateAddedProduct(addedItem, form);

          let cart = null;
          try {
            const cartResponse = await fetch(`${window.routes.cart_url}.js`, {
              headers: { Accept: 'application/json' },
            });
            if (!cartResponse.ok) throw new Error(this.dataset.cartRefreshError);
            cart = JSON.parse(await cartResponse.text());
          } catch (error) {
            console.error(error);
            this.setCartSummary(null);
            this.setDialogStatus(this.dataset.cartRefreshError);
          }

          if (cart) {
            this.setCartSummary(cart);
            this.updateCartBubble(addedItem.sections?.['cart-icon-bubble'], cart.item_count);
          } else {
            this.updateCartBubble(addedItem.sections?.['cart-icon-bubble']);
          }

          this.openDialog();

          publish(PUB_SUB_EVENTS.cartUpdate, {
            source: 'custom-product-carousel',
            productVariantId: addedItem.variant_id,
            cartData: addedItem,
          }).catch((error) => {
            console.error(error);
            this.setDialogStatus(this.dataset.cartUpdateError);
          });
        } catch (error) {
          this.setError(error.message || this.dataset.cartError);
        } finally {
          button.disabled = false;
          button.removeAttribute('aria-busy');
        }
      }

      onDotClick(event) {
        const dot = event.currentTarget;
        const slides = this.sliderComponent?.querySelectorAll('[id^="Slide-"]');
        const slide = slides?.[Number(dot.dataset.slideIndex)];
        const slider = this.sliderComponent?.querySelector('[id^="Slider-"]');
        if (!slide || !slider) return;

        const sliderLeft = slider.getBoundingClientRect().left;
        const slideLeft = slide.getBoundingClientRect().left;
        slider.scrollTo({
          left: slider.scrollLeft + slideLeft - sliderLeft,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        });
      }

      onSlideChanged(event) {
        const activeIndex = event.detail.currentPage - 1;
        this.dots?.forEach((dot, index) => {
          const active = index === activeIndex;
          dot.classList.toggle('is-active', active);
          if (active) {
            dot.setAttribute('aria-current', 'true');
          } else {
            dot.removeAttribute('aria-current');
          }
        });
      }

      onDialogClick(event) {
        if (event.target === this.dialog) this.closeDialog();
      }

      onDialogClose() {
        this.activeTrigger?.focus();
      }

      populateAddedProduct(addedItem, form) {
        const title = addedItem.product_title || form.dataset.productTitle;
        const image = addedItem.image || form.dataset.productImage;
        const price = addedItem.final_price ?? addedItem.price ?? form.dataset.productPrice;

        this.querySelector('[data-added-message]').textContent = `You have added ${title} to your shopping cart!`;
        this.querySelector('[data-added-title]').textContent = title;
        this.querySelector('[data-added-price]').textContent = this.formatMoney(price);

        const variantElement = this.querySelector('[data-added-variant]');
        const variantTitle = addedItem.variant_title;
        variantElement.hidden = !variantTitle || variantTitle === 'Default Title';
        variantElement.textContent = variantElement.hidden ? '' : variantTitle;

        const imageWrap = this.querySelector('[data-added-image-wrap]');
        const imageElement = this.querySelector('[data-added-image]');
        imageWrap.hidden = !image;
        if (image) {
          imageElement.src = image;
          imageElement.alt = title;
        } else {
          imageElement.removeAttribute('src');
          imageElement.alt = '';
        }

        this.setDialogStatus('');
      }

      setCartSummary(cart) {
        this.querySelector('[data-cart-count]').textContent = cart ? cart.item_count : '—';
        this.querySelector('[data-cart-total]').textContent = cart ? this.formatMoney(cart.total_price) : '—';
      }

      updateCartBubble(sectionHTML, itemCount) {
        const cartLink = document.getElementById('cart-icon-bubble');
        if (!cartLink) return;

        if (sectionHTML) {
          const section = new DOMParser().parseFromString(sectionHTML, 'text/html').querySelector('.shopify-section');
          if (section) {
            cartLink.innerHTML = section.innerHTML;
            return;
          }
        }

        if (typeof itemCount !== 'number') return;

        let bubble = cartLink.querySelector('.cart-count-bubble');
        if (itemCount === 0) {
          bubble?.remove();
          return;
        }

        if (!bubble) {
          bubble = document.createElement('div');
          bubble.className = 'cart-count-bubble';
          cartLink.appendChild(bubble);
        }

        bubble.replaceChildren();
        if (itemCount < 100) {
          const visibleCount = document.createElement('span');
          visibleCount.setAttribute('aria-hidden', 'true');
          visibleCount.textContent = itemCount;
          bubble.appendChild(visibleCount);
        }

        const accessibleCount = document.createElement('span');
        accessibleCount.className = 'visually-hidden';
        accessibleCount.textContent = this.dataset.cartCountLabel.replace('__COUNT__', itemCount);
        bubble.appendChild(accessibleCount);
      }

      formatMoney(cents) {
        const amount = Number(cents);
        if (!Number.isFinite(amount)) return '';

        const formats = {
          amount: [2, ',', '.'],
          amount_no_decimals: [0, ',', '.'],
          amount_with_comma_separator: [2, '.', ','],
          amount_no_decimals_with_comma_separator: [0, '.', ','],
          amount_with_apostrophe_separator: [2, "'", '.'],
          amount_with_space_separator: [2, ' ', ','],
          amount_no_decimals_with_space_separator: [0, ' ', ','],
        };
        const moneyFormat = this.dataset.moneyFormat || '${{amount}}';

        return moneyFormat.replace(/\{\{\s*(\w+)\s*\}\}/, (placeholder, token) => {
          const [precision, thousands, decimal] = formats[token] || formats.amount;
          const fixedAmount = (amount / 100).toFixed(precision);
          const [whole, fraction] = fixedAmount.split('.');
          const groupedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, thousands);
          return fraction ? `${groupedWhole}${decimal}${fraction}` : groupedWhole;
        });
      }

      setError(message) {
        const errorElement = this.querySelector('[data-carousel-error]');
        errorElement.textContent = message;
        errorElement.hidden = !message;
      }

      setDialogStatus(message) {
        this.querySelector('[data-dialog-status]').textContent = message;
      }

      openDialog() {
        if (this.dialog && !this.dialog.open) this.dialog.showModal();
      }

      closeDialog() {
        if (this.dialog?.open) this.dialog.close();
        this.activeTrigger?.focus();
      }
    }
  );
}
