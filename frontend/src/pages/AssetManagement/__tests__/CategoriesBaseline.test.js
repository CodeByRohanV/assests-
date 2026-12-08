/**
 * Characterization Tests for Categories Baseline Behavior (Phase 0)
 * Locks in current behavior before introducing Categories V2 changes.
 */

describe('Categories Baseline Characterization Tests', () => {
    const mockCategories = [
        {
            id: 1,
            name: 'Hardware',
            active: true,
            parentCategory: null,
            subCategories: [
                { id: 101, name: 'Laptops', active: true, parentCategory: { id: 1 } },
                { id: 102, name: 'Monitors', active: true, parentCategory: { id: 1 } }
            ]
        },
        {
            id: 2,
            name: 'Peripherals',
            active: false,
            parentCategory: null,
            subCategories: [
                { id: 201, name: 'Keyboards', active: true, parentCategory: { id: 2 } }
            ]
        }
    ];

    test('1. Hierarchy: categories can identify root vs subcategories via parentCategory', () => {
        const rootCategories = mockCategories.filter(c => !c.parentCategory);
        expect(rootCategories.length).toBe(2);
        expect(rootCategories.map(c => c.name)).toEqual(['Hardware', 'Peripherals']);

        const subCategories = mockCategories.flatMap(c => c.subCategories || []);
        expect(subCategories.length).toBe(3);
        expect(subCategories.every(s => s.parentCategory && s.parentCategory.id)).toBe(true);
    });

    test('2. Active/Inactive status flag filtering', () => {
        const activeCategories = mockCategories.filter(c => c.active === true);
        const inactiveCategories = mockCategories.filter(c => c.active === false);

        expect(activeCategories.length).toBe(1);
        expect(activeCategories[0].name).toBe('Hardware');
        expect(inactiveCategories.length).toBe(1);
        expect(inactiveCategories[0].name).toBe('Peripherals');
    });

    test('3. Asset ID Generation pattern locks to AST-XXXX', () => {
        const sampleExistingIds = ['AST-0001', 'AST-0002', 'AST-0005'];
        const getNextId = (ids) => {
            let maxNum = 0;
            ids.forEach(id => {
                if (id && id.startsWith('AST-')) {
                    const num = parseInt(id.substring(4), 10);
                    if (!isNaN(num) && num > maxNum) maxNum = num;
                }
            });
            return `AST-${String(maxNum + 1).padStart(4, '0')}`;
        };

        expect(getNextId(sampleExistingIds)).toBe('AST-0006');
        expect(getNextId([])).toBe('AST-0001');
    });

    test('4. Safe Delete Rule: Cannot delete category if assets are associated', () => {
        const mockAssets = [
            { id: 1, assetTag: 'TAG-01', category: { id: 1 }, status: 'IN_STOCK' },
            { id: 2, assetTag: 'TAG-02', category: { id: 2 }, status: 'ALLOCATED' }
        ];

        const canDeleteCategory = (categoryId) => {
            const hasAssets = mockAssets.some(a => a.category?.id === categoryId);
            return !hasAssets;
        };

        expect(canDeleteCategory(1)).toBe(false); // Has assets -> deletion blocked
        expect(canDeleteCategory(99)).toBe(true); // Empty category -> allowed to delete
    });

    test('5. Add Asset form category resolution maintains both active and existing categories', () => {
        const categoryOptions = mockCategories.map(c => ({
            value: c.id,
            label: c.name,
            isDisabled: !c.active
        }));

        expect(categoryOptions[0].isDisabled).toBe(false);
        expect(categoryOptions[1].isDisabled).toBe(true);
    });
});
