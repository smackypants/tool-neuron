import { colors, typography, spacing, radius } from './theme';
import type { Theme, ThemeMode } from './theme';

describe('colors', () => {
  describe('light theme', () => {
    it('should have a primary color', () => {
      expect(colors.light.primary).toBeDefined();
      expect(typeof colors.light.primary).toBe('string');
    });

    it('should have all required color keys', () => {
      const required = [
        'primary', 'secondary', 'accent', 'success', 'warning', 'error',
        'background', 'surface', 'surfaceVariant', 'border',
        'text', 'textSecondary', 'textTertiary',
      ];
      required.forEach((key) => {
        expect(colors.light).toHaveProperty(key);
      });
    });

    it('should have valid hex color values', () => {
      const hexPattern = /^#[0-9a-fA-F]{3,8}$/;
      Object.values(colors.light).forEach((color) => {
        expect(color).toMatch(hexPattern);
      });
    });

    it('should have white/light background', () => {
      expect(colors.light.background).toBe('#ffffff');
    });
  });

  describe('dark theme', () => {
    it('should have all required color keys', () => {
      const required = [
        'primary', 'secondary', 'accent', 'success', 'warning', 'error',
        'background', 'surface', 'surfaceVariant', 'border',
        'text', 'textSecondary', 'textTertiary',
      ];
      required.forEach((key) => {
        expect(colors.dark).toHaveProperty(key);
      });
    });

    it('should have valid hex color values', () => {
      const hexPattern = /^#[0-9a-fA-F]{3,8}$/;
      Object.values(colors.dark).forEach((color) => {
        expect(color).toMatch(hexPattern);
      });
    });

    it('should have dark background', () => {
      expect(colors.dark.background).toBe('#0f172a');
    });

    it('should have same number of color keys as light theme', () => {
      expect(Object.keys(colors.dark).length).toBe(Object.keys(colors.light).length);
    });
  });

  it('light and dark themes should have different backgrounds', () => {
    expect(colors.light.background).not.toBe(colors.dark.background);
  });
});

describe('typography', () => {
  it('should define h1 style', () => {
    expect(typography.h1).toBeDefined();
    expect(typography.h1.fontSize).toBe(32);
    expect(typography.h1.fontWeight).toBe('700');
    expect(typography.h1.lineHeight).toBe(40);
  });

  it('should define h2 style', () => {
    expect(typography.h2).toBeDefined();
    expect(typography.h2.fontSize).toBe(28);
  });

  it('should define h3 style', () => {
    expect(typography.h3).toBeDefined();
    expect(typography.h3.fontSize).toBe(24);
    expect(typography.h3.fontWeight).toBe('600');
  });

  it('should define h4 style', () => {
    expect(typography.h4.fontSize).toBe(20);
  });

  it('should define body style', () => {
    expect(typography.body).toBeDefined();
    expect(typography.body.fontSize).toBe(16);
    expect(typography.body.fontWeight).toBe('400');
  });

  it('should define bodySmall style', () => {
    expect(typography.bodySmall.fontSize).toBe(14);
  });

  it('should define small style', () => {
    expect(typography.small.fontSize).toBe(12);
  });

  it('should define caption style', () => {
    expect(typography.caption.fontSize).toBe(11);
  });

  it('should define label style', () => {
    expect(typography.label.fontSize).toBe(12);
    expect(typography.label.fontWeight).toBe('600');
  });

  it('heading sizes should decrease from h1 to h4', () => {
    expect(typography.h1.fontSize).toBeGreaterThan(typography.h2.fontSize);
    expect(typography.h2.fontSize).toBeGreaterThan(typography.h3.fontSize);
    expect(typography.h3.fontSize).toBeGreaterThan(typography.h4.fontSize);
  });

  it('all typography values should have positive fontSize and lineHeight', () => {
    Object.values(typography).forEach((style) => {
      expect(style.fontSize).toBeGreaterThan(0);
      expect(style.lineHeight).toBeGreaterThan(0);
    });
  });
});

describe('spacing', () => {
  it('should define xs spacing', () => {
    expect(spacing.xs).toBe(4);
  });

  it('should define sm spacing', () => {
    expect(spacing.sm).toBe(8);
  });

  it('should define md spacing', () => {
    expect(spacing.md).toBe(12);
  });

  it('should define lg spacing', () => {
    expect(spacing.lg).toBe(16);
  });

  it('should define xl spacing', () => {
    expect(spacing.xl).toBe(24);
  });

  it('should define 2xl spacing', () => {
    expect(spacing['2xl']).toBe(32);
  });

  it('spacing values should be in ascending order', () => {
    expect(spacing.xs).toBeLessThan(spacing.sm);
    expect(spacing.sm).toBeLessThan(spacing.md);
    expect(spacing.md).toBeLessThan(spacing.lg);
    expect(spacing.lg).toBeLessThan(spacing.xl);
    expect(spacing.xl).toBeLessThan(spacing['2xl']);
  });

  it('all spacing values should be positive', () => {
    Object.values(spacing).forEach((val) => {
      expect(val).toBeGreaterThan(0);
    });
  });
});

describe('radius', () => {
  it('should define sm radius', () => {
    expect(radius.sm).toBe(4);
  });

  it('should define md radius', () => {
    expect(radius.md).toBe(8);
  });

  it('should define lg radius', () => {
    expect(radius.lg).toBe(12);
  });

  it('should define xl radius', () => {
    expect(radius.xl).toBe(16);
  });

  it('should define full (circular) radius', () => {
    expect(radius.full).toBe(9999);
  });

  it('radii should increase from sm to xl', () => {
    expect(radius.sm).toBeLessThan(radius.md);
    expect(radius.md).toBeLessThan(radius.lg);
    expect(radius.lg).toBeLessThan(radius.xl);
    expect(radius.xl).toBeLessThan(radius.full);
  });
});

describe('Type exports', () => {
  it('Theme type should match the light color palette shape', () => {
    const theme: Theme = colors.light;
    expect(theme.primary).toBeDefined();
    expect(theme.background).toBeDefined();
  });

  it('ThemeMode should be "light" or "dark"', () => {
    const lightMode: ThemeMode = 'light';
    const darkMode: ThemeMode = 'dark';
    expect(lightMode).toBe('light');
    expect(darkMode).toBe('dark');
  });
});
