---
layout: post
title: Part 1 of LoRa demodulator (FFT and Audio Spectrum Analyzer)
date: 2026-12-13
code: https://github.com/MaxZischka1/FastFourierTransformProject
css: [heat-demo.css]
js: [heat-demo.js]
---

**Contents**

* TOC
{:toc}

## Introduction and Motivation

The motivation for this project really comes from two areas; my failed highschool
project trying to do something very similar and my love for youtube and specifically
3Blue1Brown.

My school had a very interesting course we could take which introduced us to these
concepts way more complex than our highschool brains could fathom some notable complex
projects were "the Joule Theif" which took a deep dive into saturating transistors and
Lenz's law but we just accepted "inductors hold energy" and would build the circuits.
One part of the course was independent study projects, a three month period where you
would think of an interesting design and then work to build it over that time.

My grade 12 idea, an 8-bit audio equilizer I had thought of over the summer after
learning how bandpass filters work. I had so much energy to try and make this project
work and spent lots of nights working it out on breadboard but in the end didn't
consider needing driving the grounding pins through transistor and instead thought a
3-bit counter would impead the ground enough. I was pissed and wanted revenge.

Fast forward a year and half and I learn a ton about FPGAs! After my brother introduced
to probably the best tutorial website in the world HDLBits. I really liked verilog and
what "writing hardware" was about so wanted to do a project.

Over this same period just like a ton of others I had gained an interest in 3Blue1Brown
and his youtube videos. My favourite series by this point was actually his differential
equation video which spent 2 videos just on Fourier Analysis but he was probably most
famous for his fourier transform video at this time. I remember watching it and just
saying "huh, I don't get this but the name and visuals are sick" to be honest it wasn't
until I watched a couple of lectures by Gilbert Strang I had this general idea and the
one thing that stuck with me was "orthgonality" thats what you are looking for. I will
spend more time talking about my understanding of this algorithm in a paragraph below.
ENJOY!

## The Fast Fourier Transform(beyong the buzz word)

As spoken about above the story of the Fourier Transform starts with "baby face
Fourier" trying to solve a math problem describing how heat propagates in 1D, 2D and 3D
surfaces. During this pursuit he came to the conclusion you could describe any initial
heat even discountinuous as the sum of sine and cosine functions which would help
solving these very difficult heat distribution problems.

I have shown below the visuals for 1D heat distribution the two key things to
understand in the visual below are that the decomposition copied from 3blue1browns
videos are showing the relationship between the function and its second derivative over
time AND that this relationship is linear meaning the function H for heat expansion of
H(x+y)=H(x)+H(y) which is what allows us to use all of those waves added up instead.

Alright so you have heard the proof now lets understand it. There is two aspects which
I want to explain; the proof Fourier showed in his 1822 paper trying to intuitively get
at how a person like Fourier goes "you think we could describe every function as sine
and cosine" and then go over how two 1950s mathemticians took this very interesting
idea and added an additional piece of elegance.

<section class="fourier-demo wide" aria-labelledby="fourier-demo-title">
<h2 id="fourier-demo-title">Fourier decomposition</h2>
<div class="heat-controls"><label>Shape <select id="heat-shape"><option value="square">Square wave</option><option value="saw">Sawtooth</option></select></label><button id="heat-start" type="button">Start</button><button id="heat-restart" type="button">Reset</button></div>
<div class="series-layout"><canvas id="heat-many" width="760" height="520" role="img" aria-label="Fourier terms add up to approximate the selected shape"></canvas>
<div class="series-math"><div class="sigma"><span id="series-n">N = 1</span><span class="sigma-symbol">∑</span><span>n = 1</span></div><div><p id="series-n-visible">N = 1</p><p>f<sub>N</sub>(x) = a₀ + ∑<sub>n=1</sub><sup>N</sup> aₙ cos(nπx)</p><p id="series-current"></p><p>u(x,t) = a₀ + ∑ aₙ cos(nπx)e⁻⁽ⁿπ⁾²ᵗ</p><p id="series-sum"></p><p class="series-key">Dashed: target · white: sum · blue: newest term</p></div></div></div>
</section>

### Fourier's heat problem (1807)

It's 1807 and we are working on the heat expansion problem and after sometime have
reached an interesting conclusion. To begin we have to imagine a function of heat on a
metal rode as some time equal to zero. I am a little dot on this heat function who is
lucky enough to start a local maxima or minima and I need to find out what is about to
happen to me as time goes on. What attribute am I looking for.

Well just based on where I am standing I know it's not because of my slope as my slope
is zero and I know I am about to change. Well its because the neighbours to my left and
right are both a little higher than me I know we are going meet some heat equilibrium
and my displacement will be a higher temperature, however this will happen as time
changes. Now put that sentence into an equation [heat expansion equation].

Now lets solve this and the best way to try that is with a very easy example and see if
we can generalize. My easy example choice is f(x) = x(x-1)^2 on the interval [0,1]. Now
lets find it second derivative f(x) = 2x - 1. If we visually show the functions side by
side, they cannot be propotional by a constant in any way. So if you were a normal
person like myself you would say this equation looks right but maybe it doesn't work
for a function like the example we gave guess the math is just wrong. A more keen
person would probably next ask what a suitable function would be given our example.

Before answering that we now shift our view to the bounds. In this example the bounds
are at (0,0) and (1,0) and it can be thought that if heat flows to the bounds it is
attached to the reservoir and as a result the stay at zero forever. Now we have two
constraints to find a function to work for this equation, a function whose second
derivative is proportional to the function AND has bounds that allow the statement
T(0,t) = T(L,t) = 0 to be true.

Now with these two hints the keen person may have to do some thinking but may reach the
conclusion of something like a trigonometric solution after just the first constraints
of f(x) = Cf''(x) but for the second constraint you really need to dig deep into
testing the trig functions. Here we present our two best guesses expanded over time
just like the examples over in figure 3. The key different to notes is how sine
disolves versus cosine and it is obvious to see after looking at the second derivative
and the bounds it has. After these two constraints we are left with one function. Great
we found a singular function to agree with our math what good does that do.

### From one solution to every function

The third jump is the difference between a keen person and Fourier. For this we aren't
actually going to use Fourier's connection between power series and fourier series.
Instead I think its better to frame it using linear algerbra knowledge. In linear
algebra one key idea is expressing any point as a sum of two vectors. That is in a 2D
plane you can express any point P as the linear combination of two vectors as long as
they aren't zero or parrallel.

Now imagine we have all these function that could be 1D temperature functions that
expand and we are confident about it. We hold two other properties we have found a
singular function that agrees with our math and intuitive observations AND we know this
heat dissapation is linear. Now we have some really useful information, the most
important being that we REALLY like sine functions so what if we try to just express
every point as a singular vector called T(xn) on point xn. Now lets say every point
isn't on the same xy plane but to all a new point you are adding a new dimension. You
vector as you add each point goes [x1] to [x1,x2] and so on to [x1,x2,...,xn].

And now return to what we trying to get out of this, a bunch of sinusodal functions. A
property which again helps us is the portionality of sine functions. [integral of
sin(mpix)*sin(npix) when m != n is zero. So connect these points from different areas
and strech your imagination. Imagine each vector point to be a singular frequecny of a
sine function. The final function we want to express is in the infinite dimension of
all of these portional vectors and each frequency brings us a bit closer to the
infinite dimension point. This is alternative approach to thinking about how Joeseph
Fourier discovered the Fourier Series. The next paragraph will get into the application
of this discovery.

### The Cooley-Tukey FFT

Note: This paragraph is more a summary on the youtube video I hyperlink in the paragraph
{: .aside}

The first way I learned about the Cooley-Tuckey Radix-2 Algorithm was a naive grade 12
who had learned first about the Fourier Transform and thought what's the big deal we
take an integral and make it discrete taking away some accuracy and then we an O(n^2)
algorithm apply divide and conquer and have an O(nlog(n)) algorithm. Whats so famous
about that. The genuis of this algorithm lies a lot in the ability to take advantage of
the symetry of the multiplying term to then be allowed to apply a divide and conquer
algorithm.

Once learning the genius of symettry you can understand how someone could split the
terms and multiply at the same time instead of splitting first and then multiplying. My
explaination is a near copy of [Reducible](https://www.youtube.com/watch?v=h7apO7q16V0)
who made a genius visual explaination bridging polynomials and the multiplying term. I
am about to give the accelerated solution but I highly urge people to watch that video.

To start, we won't discuss the FFT and for this entire conversation just think about the
algorithm as some set of multipliers mutliplying each sample so it is N multiplications for
N samples. There
is a great lead up to motivate speed of polynomial multiplication but we will move to
talking about a general 3rd degree polynomial a0 + a1x + a2x^2 + a3x^3. TBC...

### What's next

A full write-up of this project is coming soon. For now, check out the
[GitHub repo](https://github.com/MaxZischka1/FastFourierTransformProject) and my
[post on X](https://x.com/MaxZischka1/status/2121126179226927585), which show where the
project stands right now.

## Current state

### Arty A7 (1024-point FFT)

![Arty A7 build with the MAX9814 mic, band-pass filter, Arty A7 FPGA board and 8x8 LED matrix labeled](arty-a7-build.jpg)

<video src="arty-a7-demo.mp4" controls playsinline preload="metadata"></video>

The FFT ported from the iCE40 to an Arty A7 and grown from 8 to 1024 points. Test
tones from 550 to 2260 Hz play one at a time, then sweep through all of them. The
bins are grouped into 8 log-spaced bands, one per LED column.

### iCE40 UP5K (8-point FFT)

![Breadboard with a MAX9814 mic amp, Sallen-Key low-pass filter, MCP3201 12-bit ADC, iCE40 UP5K FPGA, and 2N3904 common-cathode drivers](breadboard.jpg)

<video src="freq1.mp4" controls playsinline preload="metadata"></video>

Working well when the tone is at the exact center of a bin.

<video src="freq2.mp4" controls playsinline preload="metadata"></video>

When the tone isn't at the exact center of a bin, the energy spreads into the
neighboring bins.
