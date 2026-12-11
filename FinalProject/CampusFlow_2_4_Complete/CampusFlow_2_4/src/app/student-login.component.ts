import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { StudentAccountService } from './student-account.service';

@Component({
 selector: 'app-student-login', standalone:true,imports:[FormsModule],
 template:`
 <div class="auth-page">
   <section class="auth-story">
    <a class="auth-logo" href="/"><span class="auth-symbol">✦</span> Campus<span>Flow</span></a>
    <div class="auth-story-content"><span class="auth-eyebrow">YOUR CAMPUS, SIMPLIFIED</span><h1>One place for<br>every part of<br><em>student life.</em></h1><p>Keep classes, work shifts, deadlines and your next big opportunity in sync. Your own schedule, securely saved to your account.</p>
    <div class="auth-story-pills"><span>✓ Personal dashboard</span><span>✓ Conflict alerts</span><span>✓ Calendar imports</span></div></div>
    <div class="auth-credit">CampusFlow · Avengers Team</div>
   </section>
   <main class="auth-main"><div class="auth-form-card">
     <div class="auth-mobile-logo">✦ CampusFlow</div>
     <span class="auth-kicker">WELCOME TO CAMPUSFLOW</span>
     <h2>{{mode==='login'?'Welcome back':'Create your student account'}}</h2>
     <p class="auth-intro">{{mode==='login'?'Sign in to access your personal campus planner.':'Your classes, work shifts and tasks will be saved under your own account.'}}</p>
     <div class="auth-tabs" role="group" aria-label="Account options"><button type="button" [class.selected]="mode==='login'" (click)="mode='login';error=''">Sign in</button><button type="button" [class.selected]="mode==='register'" (click)="mode='register';error=''">Create account</button></div>
     <form (ngSubmit)="submit()">
       @if(mode==='register'){<label for="studentName">Full name</label><input id="studentName" name="studentName" type="text" autocomplete="name" minlength="2" maxlength="100" placeholder="Your name" [(ngModel)]="name" required />}
       <label for="studentEmail">Email address</label><input id="studentEmail" name="email" type="email" autocomplete="username" placeholder="you@example.com" [(ngModel)]="email" required />
       <label for="studentPass">Password</label><input id="studentPass" name="password" [attr.autocomplete]="mode==='register'?'new-password':'current-password'" [type]="showPassword?'text':'password'" [minlength]="mode==='register'?10:null" maxlength="128" placeholder="{{mode==='register'?'At least 10 characters':'Your password'}}" [(ngModel)]="password" required />
       <label class="auth-show"><input type="checkbox" name="showPass" [(ngModel)]="showPassword" /> Show password</label>
       @if(mode==='register'){<label for="studentConfirm">Confirm password</label><input id="studentConfirm" type="password" autocomplete="new-password" name="confirmPassword" [(ngModel)]="confirmPassword" required />}
       @if(error||account.error()){<p class="auth-error" role="alert">{{error || account.error()}}</p>}
       <button class="auth-submit" type="submit" [disabled]="account.busy()">{{account.busy()?'Please wait…':mode==='login'?'Sign in to CampusFlow':'Create my account'}} <span>→</span></button>
     </form>
     <div class="auth-note"><strong>University connection:</strong> Your CampusFlow account is separate from FanshaweOnline. University SSO requires approval and setup; no school password is collected here.</div>
   </div></main>
 </div>
 `
})
export class StudentLoginComponent {
  constructor(public readonly account:StudentAccountService){}
  mode:'login'|'register'='login';
  name=''; email='';password='';confirmPassword='';showPassword=false;error='';
  async submit():Promise<void>{
    this.error='';
    if(this.mode==='register'){
      if(this.password.length<10){this.error='Choose a password with at least 10 characters.';return;}
      if(this.password!==this.confirmPassword){this.error='Passwords do not match.';return;}
    }
    try{
      if(this.mode==='register')await this.account.register(this.name,this.email,this.password);
      else await this.account.signIn(this.email,this.password);
      this.password='';this.confirmPassword='';
    }catch(e){this.error=e instanceof Error?e.message:'Unable to sign in.';}
  }
}
