package com.invest.agregadorinvestimento.entity;


import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;

@Entity
@Table(name = "tb_account_stocks")
public class AccountStock {
    
    @EmbeddedId
    private AccountStockId id;

    @ManyToOne
    @MapsId("accountId")//nome do atributo dentro do AccountStockId
    @JoinColumn(name="account_id")
    private Account account;

    @ManyToOne
    @MapsId("stockId")//nome do atributo dentro do AccountStockId
    @JoinColumn(name="stock_id")
    private Stock stock;

    @Column(name = "quantity")//quantidade de ações daquela stock naquela conta
    private Integer quantity;

    public AccountStock() {
    }
    public AccountStock(AccountStockId id, Account account, Stock stock, Integer quantity) {
        this.id = id;
        this.account = account;
        this.stock = stock;
        this.quantity = quantity;
    }

    public AccountStockId getId() {
        return id;
    }

    public void setId(AccountStockId id) {
        this.id = id;
    }

    public Account getAccount() {
        return account;
    }

    public void setAccount(Account account) {
        this.account = account;
    }

    public Stock getStock() {
        return stock;
    }

    public void setStock(Stock stock) {
        this.stock = stock;
    }

    public Integer getQuantity() {
        return quantity;
    }

    public void setQuantity(Integer quantity) {
        this.quantity = quantity;
    }

    

}