describe('ZELIT - Music & Playlist App', () => {
  it('loads the home page and navigates to Sign In', () => {
    cy.visit('/');
    cy.contains('Sign In').click();
    cy.url().should('include', '/signin');
  });
  it('signs in and performs Song/Playlist CRUD operations', () => {
    cy.visit('/signin');
    cy.get('input[type="email"]').type('testuser@example.com');
    cy.get('input[type="password"]').type('Password123!');
    cy.get('button[type="submit"]').click();

    cy.contains('Sign Out').should('be.visible');
    cy.contains('Add Song').click();   

    cy.get('input[name="title"]').type('Test Track');
    cy.get('input[name="artist"]').type('Test Artist');
    cy.get('button[type="submit"]').click();

    cy.contains('Test Track').should('be.visible');
    cy.contains('Test Track').parent().contains('Edit').click();
    cy.get('input[name="title"]').clear().type('Updated Track');
    cy.get('button[type="submit"]').click();
    
    cy.contains('Updated Track').should('be.visible');
    cy.contains('Updated Track').parent().contains('Delete').click();
    cy.contains('Updated Track').should('not.exist');
  });
});
